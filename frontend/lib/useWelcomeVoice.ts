/**
 * @file useWelcomeVoice.ts
 * @description Offline-first female AI welcome voice hook built on the browser
 * Web Speech Synthesis API (`window.speechSynthesis`).
 *
 * Design goals:
 * - Zero paid API keys required and 100% offline capable.
 * - Speaks a concise 15-20 second welcome brief on every entry to the Welcome Page.
 * - Prioritizes natural female English voices installed on the host OS/browser.
 * - Handles browser autoplay restrictions cleanly by retrying on the first user
 *   interaction (click/tap/keydown) if initial autoplay is blocked, while always
 *   exposing explicit Play / Replay / Stop controls.
 *
 * Extension note (external TTS):
 * Replace `speakNow()` with a server-side audio stream (`/api/tts`) if you want
 * identical cloud voice timbre across all devices, keeping this Web Speech API
 * block as the automatic offline fallback.
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** ~48 words -> roughly 17 to 19 seconds at speech rate 0.96. */
export const WELCOME_SCRIPT =
  "Welcome to LabLoop, your university laboratory assistant. Here you can record daily lab attendance, learn Physics, Chemistry, Electronics, and Bio instruments with grounded step-by-step guides and illustrated posters, and report faults by voice or camera for instant safety checks and live technician dispatch. Choose your workspace to begin.";

const FEMALE_VOICE_HINTS = [
  "google uk english female",
  "google us english",
  "microsoft zira",
  "microsoft aria",
  "microsoft neera",
  "microsoft neerja",
  "microsoft heera",
  "samantha",
  "victoria",
  "karen",
  "moira",
  "tessa",
  "veena",
  "fiona",
  "allison",
  "ava",
  "susan",
  "serena",
  "female",
];

function selectBestFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  // Prefer explicit known female voice names (Indian / UK / US English first).
  for (const hint of FEMALE_VOICE_HINTS) {
    const match = pool.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }

  // Fallback to en-IN or en-GB English voice if available, otherwise first English voice.
  return (
    pool.find((v) => v.lang.toLowerCase() === "en-in") ??
    pool.find((v) => v.lang.toLowerCase() === "en-gb") ??
    pool[0] ??
    null
  );
}

export interface WelcomeVoiceState {
  supported: boolean;
  speaking: boolean;
  blockedByAutoplay: boolean;
  muted: boolean;
  progress: number;
  voiceLabel: string;
  play: () => void;
  stop: () => void;
  toggleMute: () => void;
}

export function useWelcomeVoice(autoPlayOnEntry = true): WelcomeVoiceState {
  const supported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const [speaking, setSpeaking] = useState(false);
  const [blockedByAutoplay, setBlockedByAutoplay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [voiceLabel, setVoiceLabel] = useState("Offline female voice");

  const hasPlayedThisEntryRef = useRef(false);
  const mutedRef = useRef(false);
  const progressTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const clearProgressTimer = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearProgressTimer();
    setSpeaking(false);
    setProgress(0);
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors on older browsers
      }
    }
  }, [clearProgressTimer, supported]);

  const speakNow = useCallback(
    (isManualTrigger = false) => {
      if (!supported) return;
      if (mutedRef.current && !isManualTrigger) return;

      try {
        window.speechSynthesis.cancel();
      } catch {
        // Safe cancel guard
      }

      const utterance = new SpeechSynthesisUtterance(WELCOME_SCRIPT);
      utterance.lang = "en-IN";
      utterance.rate = 0.96;
      utterance.pitch = 1.06;
      utterance.volume = 1;

      const availableVoices = window.speechSynthesis.getVoices();
      const chosen = selectBestFemaleVoice(availableVoices);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
        setVoiceLabel(`${chosen.name} (offline)`);
      }

      const estimatedMs = 18000;

      utterance.onstart = () => {
        hasPlayedThisEntryRef.current = true;
        setBlockedByAutoplay(false);
        setSpeaking(true);
        startedAtRef.current = Date.now();
        clearProgressTimer();
        progressTimerRef.current = window.setInterval(() => {
          const pct = Math.min(100, ((Date.now() - startedAtRef.current) / estimatedMs) * 100);
          setProgress(pct);
        }, 120);
      };

      utterance.onend = () => {
        clearProgressTimer();
        setSpeaking(false);
        setProgress(100);
      };

      utterance.onerror = (evt) => {
        clearProgressTimer();
        setSpeaking(false);
        setProgress(0);
        if (evt.error === "not-allowed" || evt.error === "audio-busy") {
          setBlockedByAutoplay(true);
        }
      };

      try {
        window.speechSynthesis.speak(utterance);
        // Detect silent autoplay blocking in Chromium/Safari after a brief tick.
        if (!isManualTrigger) {
          window.setTimeout(() => {
            if (
              !hasPlayedThisEntryRef.current &&
              !window.speechSynthesis.speaking &&
              !window.speechSynthesis.pending
            ) {
              setBlockedByAutoplay(true);
            }
          }, 450);
        }
      } catch {
        setBlockedByAutoplay(true);
      }
    },
    [clearProgressTimer, supported]
  );

  const play = useCallback(() => {
    mutedRef.current = false;
    setMuted(false);
    speakNow(true);
  }, [speakNow]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next) {
        stop();
      } else {
        speakNow(true);
      }
      return next;
    });
  }, [speakNow, stop]);

  useEffect(() => {
    if (!supported) return;

    const handleVoicesLoaded = () => {
      const chosen = selectBestFemaleVoice(window.speechSynthesis.getVoices());
      if (chosen) {
        setVoiceLabel(`${chosen.name} (offline)`);
      }
    };

    handleVoicesLoaded();
    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesLoaded);

    if (autoPlayOnEntry) {
      const kickTimer = window.setTimeout(() => {
        speakNow(false);
      }, 650);

      // If browser blocks autoplay on entry, start automatically on first pointer/key gesture.
      const handleFirstGesture = () => {
        if (!hasPlayedThisEntryRef.current && !mutedRef.current) {
          speakNow(true);
        }
      };
      window.addEventListener("pointerdown", handleFirstGesture, { once: true });
      window.addEventListener("keydown", handleFirstGesture, { once: true });

      return () => {
        window.clearTimeout(kickTimer);
        window.removeEventListener("pointerdown", handleFirstGesture);
        window.removeEventListener("keydown", handleFirstGesture);
        window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesLoaded);
        stop();
      };
    }

    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesLoaded);
      stop();
    };
  }, [autoPlayOnEntry, speakNow, stop, supported]);

  return {
    supported,
    speaking,
    blockedByAutoplay,
    muted,
    progress,
    voiceLabel,
    play,
    stop,
    toggleMute,
  };
}
