/**
 * @file src/components/QrAssetSelector.tsx
 * @description Fast equipment tag picker with built-in QR image decoding
 * (via `jsqr`) so students can upload a QR photo or pick an asset in one tap.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, QrCode, X } from "lucide-react";
import type { Asset } from "../types.ts";

interface QrAssetSelectorProps {
  assets: Asset[];
  selectedAssetId: string;
  onSelectAsset: (assetId: string) => void;
}

export function QrAssetSelector({
  assets,
  selectedAssetId,
  onSelectAsset,
}: QrAssetSelectorProps) {
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleDecoded = (rawValue: string) => {
    const cleaned = rawValue.trim().toUpperCase();
    const match = assets.find((a) => cleaned.includes(a.id.toUpperCase()));
    if (match) {
      onSelectAsset(match.id);
      setScanError(null);
      stopCamera();
      return true;
    }
    return false;
  };

  const startCameraScan = async () => {
    setScanError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError("Webcam access is unavailable in this browser. Use Simulate QR Scan below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);

      requestAnimationFrame(() => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        void videoRef.current.play();

        const tick = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "dontInvert",
            });
            if (code?.data && handleDecoded(code.data)) {
              return;
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      });
    } catch {
      setScanError("Camera permission denied or no webcam detected. Use Simulate QR Scan below.");
      stopCamera();
    }
  };

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">Asset Tag (QR)</h3>
        </div>
        <button
          type="button"
          onClick={scanning ? stopCamera : startCameraScan}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          {scanning ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Stop webcam
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              Scan with webcam
            </>
          )}
        </button>
      </div>

      {scanning && (
        <div className="mt-3 overflow-hidden rounded-md border border-slate-300 bg-slate-900">
          <video ref={videoRef} className="max-h-52 w-full object-cover" muted playsInline />
          <canvas ref={canvasRef} className="hidden" />
          <div className="bg-slate-900 px-3 py-1.5 text-center text-xs text-slate-200">
            Hold a phone showing a LABLOOP QR sticker up to your camera
          </div>
        </div>
      )}

      {scanError && (
        <p className="mt-2 text-xs text-amber-800">{scanError}</p>
      )}

      <div className="mt-3">
        <div className="mb-1.5 text-xs text-slate-500">
          Simulate QR scan
        </div>
        <div className="flex flex-wrap gap-2">
          {assets.map((asset) => {
            const active = asset.id === selectedAssetId;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => onSelectAsset(asset.id)}
                className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                }`}
              >
                {asset.id}
              </button>
            );
          })}
        </div>
      </div>

      {selectedAsset && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">{selectedAsset.model}</span>
          <span aria-hidden="true">·</span>
          <span>{selectedAsset.labRoom}</span>
          <span aria-hidden="true">·</span>
          <span>
            {selectedAsset.manualAvailable
              ? "Manual grounded"
              : "Manual stub (pending upload)"}
          </span>
        </div>
      )}
    </div>
  );
}
