/**
 * @file src/components/CameraCaptureModal.tsx
 * @description Live `getUserMedia` camera modal allowing students to snap an
 * instrument fault directly from a phone or laptop webcam and attach it inline.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, SwitchCamera, X } from "lucide-react";

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string, mimeType: string) => void;
  title?: string;
}

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
  title = "Capture Instrument Photo",
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      setSnapshot(null);
      setError(null);
      return;
    }

    if (snapshot) return;

    let cancelled = false;
    async function start() {
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Camera access is not supported in this browser. Use Upload Photo instead.");
        return;
      }
      try {
        stopStream();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        setError("Camera permission denied or no camera available. Use Upload Photo instead.");
      }
    }

    void start();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode, snapshot]);

  if (!open) return null;

  const takeSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    stopStream();
    setSnapshot(dataUrl);
  };

  const confirmSnapshot = () => {
    if (!snapshot) return;
    onCapture(snapshot, "image/jpeg");
    setSnapshot(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close camera"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative bg-slate-900">
          {error ? (
            <div className="flex h-64 items-center justify-center px-6 text-center text-xs text-slate-200">
              {error}
            </div>
          ) : snapshot ? (
            <img src={snapshot} alt="Captured instrument" className="h-72 w-full object-contain" />
          ) : (
            <video
              ref={videoRef}
              className="h-72 w-full object-cover"
              muted
              playsInline
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex items-center justify-between gap-2 bg-white px-4 py-3">
          {snapshot ? (
            <>
              <button
                type="button"
                onClick={() => setSnapshot(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retake
              </button>
              <button
                type="button"
                onClick={confirmSnapshot}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Use this photo
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <SwitchCamera className="h-3.5 w-3.5" aria-hidden="true" />
                Flip
              </button>
              <button
                type="button"
                disabled={Boolean(error)}
                onClick={takeSnapshot}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Capture photo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
