/**
 * @file src/pages/QrCodesPage.tsx
 * @description Printable equipment QR sticker gallery and 1-click downloadable
 * fault test images for quick live demos without cluttering the intake screen.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import QRCode from "qrcode";
import { DEMO_SAMPLES } from "../data/demoSamples.ts";
import type { Asset } from "../types.ts";

interface QrCodesPageProps {
  assets: Asset[];
  onUseAssetInStudent: (assetId: string) => void;
}

export function QrCodesPage({ assets, onUseAssetInStudent }: QrCodesPageProps) {
  const [dataUrls, setDataUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    async function generateAll() {
      const next: Record<string, string> = {};
      for (const asset of assets) {
        try {
          next[asset.id] = await QRCode.toDataURL(asset.id, {
            width: 240,
            margin: 2,
            color: { dark: "#0f172a", light: "#ffffff" },
          });
        } catch {
          // Ignore individual QR render error
        }
      }
      if (!cancelled) setDataUrls(next);
    }
    void generateAll();
    return () => {
      cancelled = true;
    };
  }, [assets]);

  return (
    <main className="mx-auto max-w-[1200px] space-y-10 px-4 py-8 sm:px-6">
      <section>
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Printable Lab Asset QR Stickers
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Show any QR code on a phone to the Student webcam scanner, or tap Open in Fault Help.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex aspect-square items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
                {dataUrls[asset.id] ? (
                  <img
                    src={dataUrls[asset.id]}
                    alt={`QR code for ${asset.id}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-slate-400">Generating QR…</div>
                )}
              </div>
              <div className="mt-3 font-mono text-sm font-semibold text-slate-900">
                {asset.id}
              </div>
              <div className="text-xs text-slate-600">{asset.model}</div>
              <div className="mt-0.5 text-xs text-slate-500">{asset.labRoom}</div>
              <button
                type="button"
                onClick={() => onUseAssetInStudent(asset.id)}
                className="mt-4 w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
              >
                Open in Fault Help
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Downloadable test photos (NOT pre-loaded into the upload chat) */}
      <section className="border-t border-slate-200 pt-8">
        <div className="mb-4">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Download Test Fault Photos
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Save any of these locally to upload manually inside the Student Fault Help chat during live demos.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DEMO_SAMPLES.map((sample) => (
            <div
              key={sample.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <img
                src={sample.imageSrc}
                alt={sample.fallbackLabel}
                referrerPolicy="no-referrer"
                className="h-36 w-full object-cover border-b border-slate-200"
              />
              <div className="flex flex-1 flex-col justify-between p-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {sample.title}
                  </div>
                  <div className="text-xs text-slate-500">{sample.fallbackLabel}</div>
                </div>
                <a
                  href={sample.imageSrc}
                  download={`${sample.id}.jpg`}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download photo
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
