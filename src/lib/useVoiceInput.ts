/**
 * @file src/lib/useVoiceInput.ts
 * @description Reusable React hook wrapping browser Web Speech Recognition for
 * hands-free voice dictation in Helper Chat, Fault Help, and Technician repair
 * notes — zero cloud cost and clear user feedback when unsupported.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoiceInput(onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const callbackRef = useRef(onTranscript);
  callbackRef.current = onTranscript;

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setNotice("Voice input is unavailable in this browser — type directly instead.");
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0].transcript)
          .join(" ");
        callbackRef.current(transcript);
      };
      rec.onerror = () => {
        setNotice("Microphone unavailable — continue typing.");
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setNotice(null);
      setListening(true);
    } catch {
      setNotice("Could not start microphone — continue typing.");
    }
  };

  return { listening, notice, toggle };
}
