/**
 * Lightweight local ML retrieval & classification engine (zero Python/GPU dependency).
 * Trains automatically on the 4-lab Indian University UGC/AICTE SOP corpus in <20ms:
 *  1. Tokenization + stopword filtering + lightweight suffix normalization
 *  2. TF-IDF + Cosine Similarity + BM25 hybrid retrieval ranking
 *  3. Multinomial Naive Bayes classifier predicting Lab Department + Instrument Class
 */

import type { InstrumentClass, LabDepartment } from "../backend/schemas/diagnosticSchema.ts";

export interface IndexedSopChunk {
  chunkId: string;
  lab: LabDepartment | string;
  instrument: string;
  instrumentClass: InstrumentClass;
  symptomKeywords: string[];
  topic: string;
  sourceDoc: string;
  section: string;
  pageRef: string;
  pending_manual_upload: boolean;
  disclaimer?: string;
  content: string;
  quickCheck: string;
  procedureSteps?: string[];
}

export interface RetrievalHit {
  chunk: IndexedSopChunk;
  score: number;
  bm25Score: number;
  cosineScore: number;
}

export interface LabClassification {
  predictedLab: string;
  predictedInstrumentClass: InstrumentClass;
  confidence: number;
  labScores: Array<{ lab: string; probability: number }>;
}

const STOPWORDS = new Set([
  "the", "is", "are", "was", "were", "a", "an", "and", "or", "to", "of", "in",
  "on", "for", "with", "at", "by", "from", "as", "it", "this", "that", "how",
  "do", "does", "can", "will", "be", "not", "no", "my", "our", "we", "i", "use",
  "please", "tell", "me", "show", "give", "lab", "step", "steps", "what", "why",
]);

function stem(token: string): string {
  if (token.length <= 3) return token;
  return token
    .replace(/(ing|tion|ment|ness|able|ible|ally|ers|ies|es|ed|s)$/i, (m) => {
      if (m.toLowerCase() === "ies") return "y";
      return "";
    });
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
    .map(stem);
}

export class LabLoopMLEngine {
  private chunks: IndexedSopChunk[] = [];
  private df = new Map<string, number>();
  private docVectors: Array<Map<string, number>> = [];
  private docLengths: number[] = [];
  private avgDocLen = 1;
  private docTermCounts: Array<Map<string, number>> = [];

  // Naive Bayes state per lab department
  private labCounts = new Map<string, number>();
  private labTokenCounts = new Map<string, Map<string, number>>();
  private labTotalTokens = new Map<string, number>();
  private vocab = new Set<string>();
  public trainedAt = "";

  public train(chunks: IndexedSopChunk[]): void {
    this.chunks = chunks;
    this.df.clear();
    this.docVectors = [];
    this.docLengths = [];
    this.docTermCounts = [];
    this.labCounts.clear();
    this.labTokenCounts.clear();
    this.labTotalTokens.clear();
    this.vocab.clear();

    let totalLen = 0;

    for (const chunk of chunks) {
      const fullText = [
        chunk.lab,
        chunk.instrument,
        chunk.topic,
        chunk.section,
        chunk.content,
        chunk.quickCheck,
        chunk.symptomKeywords.join(" "),
        (chunk.procedureSteps ?? []).join(" "),
      ].join(" ");

      const tokens = tokenize(fullText);
      totalLen += tokens.length;
      this.docLengths.push(tokens.length);

      const tf = new Map<string, number>();
      for (const tok of tokens) {
        tf.set(tok, (tf.get(tok) ?? 0) + 1);
        this.vocab.add(tok);
      }
      this.docTermCounts.push(tf);

      for (const term of tf.keys()) {
        this.df.set(term, (this.df.get(term) ?? 0) + 1);
      }

      // Naive Bayes class accumulators
      const lab = chunk.lab || "Instrumentation & ECE Lab";
      this.labCounts.set(lab, (this.labCounts.get(lab) ?? 0) + 1);
      if (!this.labTokenCounts.has(lab)) {
        this.labTokenCounts.set(lab, new Map<string, number>());
      }
      const labMap = this.labTokenCounts.get(lab)!;
      for (const tok of tokens) {
        labMap.set(tok, (labMap.get(tok) ?? 0) + 1);
        this.labTotalTokens.set(lab, (this.labTotalTokens.get(lab) ?? 0) + 1);
      }
    }

    const N = Math.max(chunks.length, 1);
    this.avgDocLen = totalLen / N || 1;

    // Build normalized TF-IDF vectors for Cosine Similarity
    for (let i = 0; i < chunks.length; i++) {
      const tf = this.docTermCounts[i];
      const vec = new Map<string, number>();
      let normSq = 0;
      for (const [term, count] of tf.entries()) {
        const idf = Math.log((N + 1) / ((this.df.get(term) ?? 0) + 1)) + 1;
        const w = (1 + Math.log(count)) * idf;
        vec.set(term, w);
        normSq += w * w;
      }
      const norm = Math.sqrt(normSq) || 1;
      for (const [term, w] of vec.entries()) {
        vec.set(term, w / norm);
      }
      this.docVectors.push(vec);
    }

    this.trainedAt = new Date().toISOString();
  }

  public getMetrics() {
    return {
      algorithm: "Hybrid BM25 + TF-IDF Cosine + Multinomial Naive Bayes",
      indexedChunks: this.chunks.length,
      vocabularySize: this.vocab.size,
      labsCovered: Array.from(this.labCounts.keys()),
      trainedAt: this.trainedAt,
    };
  }

  /**
   * Predicts the most likely Lab Department & Instrument Class with calibrated probabilities.
   */
  public classify(queryText: string): LabClassification {
    const tokens = tokenize(queryText);
    const labs = Array.from(this.labCounts.keys());
    const V = Math.max(this.vocab.size, 1);
    const totalDocs = Math.max(this.chunks.length, 1);

    const logProbs: Array<{ lab: string; lp: number }> = labs.map((lab) => {
      const prior = Math.log((this.labCounts.get(lab) ?? 1) / totalDocs);
      const tokenCounts = this.labTokenCounts.get(lab)!;
      const totalLabToks = this.labTotalTokens.get(lab) ?? 0;
      let lp = prior;
      for (const tok of tokens) {
        const c = tokenCounts.get(tok) ?? 0;
        lp += Math.log((c + 1) / (totalLabToks + V));
      }
      return { lab, lp };
    });

    const maxLp = Math.max(...logProbs.map((x) => x.lp), -Infinity);
    const expScores = logProbs.map((x) => ({
      lab: x.lab,
      val: Math.exp(x.lp - maxLp),
    }));
    const sumExp = expScores.reduce((acc, x) => acc + x.val, 0) || 1;

    const labScores = expScores
      .map((x) => ({
        lab: x.lab,
        probability: Math.round((x.val / sumExp) * 1000) / 1000,
      }))
      .sort((a, b) => b.probability - a.probability);

    const topHit = this.retrieve(queryText, { limit: 1 })[0];
    return {
      predictedLab: labScores[0]?.lab ?? "Instrumentation & ECE Lab",
      predictedInstrumentClass: topHit?.chunk.instrumentClass ?? "unknown",
      confidence: labScores[0]?.probability ?? 0.5,
      labScores,
    };
  }

  /**
   * Hybrid BM25 + TF-IDF Cosine retrieval over the SOP corpus.
   */
  public retrieve(
    queryText: string,
    opts?: {
      labFilter?: string;
      instrumentClass?: InstrumentClass;
      limit?: number;
    }
  ): RetrievalHit[] {
    const queryTokens = tokenize(queryText);
    const queryLower = queryText.toLowerCase();
    const N = Math.max(this.chunks.length, 1);

    // Query TF-IDF vector
    const qTf = new Map<string, number>();
    for (const tok of queryTokens) {
      qTf.set(tok, (qTf.get(tok) ?? 0) + 1);
    }
    const qVec = new Map<string, number>();
    let qNormSq = 0;
    for (const [term, count] of qTf.entries()) {
      const dfVal = this.df.get(term) ?? 0;
      const idf = Math.log((N + 1) / (dfVal + 1)) + 1;
      const w = (1 + Math.log(count)) * idf;
      qVec.set(term, w);
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq) || 1;
    for (const [term, w] of qVec.entries()) {
      qVec.set(term, w / qNorm);
    }

    const k1 = 1.5;
    const b = 0.75;

    const hits: RetrievalHit[] = this.chunks.map((chunk, idx) => {
      // BM25 lexical score
      let bm25 = 0;
      const docTf = this.docTermCounts[idx];
      const dl = this.docLengths[idx];
      for (const term of queryTokens) {
        const f = docTf.get(term) ?? 0;
        if (f === 0) continue;
        const n = this.df.get(term) ?? 0;
        const idf = Math.log((N - n + 0.5) / (n + 0.5) + 1);
        bm25 += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * dl) / this.avgDocLen));
      }

      // Cosine similarity over TF-IDF vectors
      let cosine = 0;
      const dVec = this.docVectors[idx];
      for (const [term, qw] of qVec.entries()) {
        const dw = dVec.get(term);
        if (dw) cosine += qw * dw;
      }

      // Exact phrase + filter boosts
      let boost = 0;
      if (opts?.instrumentClass && chunk.instrumentClass === opts.instrumentClass) {
        boost += 1.6;
      }
      if (opts?.labFilter && chunk.lab === opts.labFilter) {
        boost += 0.9;
      }
      for (const kw of chunk.symptomKeywords) {
        if (queryLower.includes(kw.toLowerCase())) {
          boost += 0.55;
        }
      }

      const normalizedBm25 = Math.min(bm25 / 12, 1);
      const totalScore = Math.round((normalizedBm25 * 0.55 + cosine * 0.45 + boost) * 100) / 100;

      return {
        chunk,
        score: totalScore,
        bm25Score: Math.round(normalizedBm25 * 100) / 100,
        cosineScore: Math.round(cosine * 100) / 100,
      };
    });

    const filtered =
      opts?.instrumentClass && opts.instrumentClass !== "unknown"
        ? hits.filter(
            (h) => h.chunk.instrumentClass === opts.instrumentClass || h.score >= 0.4
          )
        : hits;

    return (filtered.length > 0 ? filtered : hits)
      .sort((a, b) => b.score - a.score)
      .slice(0, opts?.limit ?? 4);
  }
}

export const mlEngine = new LabLoopMLEngine();
