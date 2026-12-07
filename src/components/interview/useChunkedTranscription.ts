"use client";

import { useEffect, useRef } from "react";
import { Track, ParticipantEvent, type LocalTrackPublication } from "livekit-client";
import { useLocalParticipant } from "@livekit/components-react";

const CHUNK_MS = 5000;

interface IWindowWithSpeech extends Window {
  SpeechRecognition?: any;
  webkitSpeechRecognition?: any;
}

/**
 * High-Performance Cross-Platform Transcription Hook (iOS, Android, PC)
 *
 * 1. Primary Engine (Web Speech API):
 *    Uses the browser's built-in text-to-speech / speech-to-text recognition engine
 *    (`webkitSpeechRecognition` / `SpeechRecognition`) on supported browsers
 *    (Chrome/Edge/Safari on PC, Android, iOS 14.5+).
 *    Provides instant, zero-cost, ultra-low latency transcription segments.
 *
 * 2. Mobile & Safari Optimization:
 *    Maintains an active auto-restart loop with debounce to overcome iOS/Android
 *    silence aborts, along with local speech deduplication.
 *
 * 3. Fallback Engine (MediaRecorder -> Whisper):
 *    If the browser does not support Web Speech Recognition (e.g. Firefox) or
 *    encounters permission blocks, automatically falls back to 5s chunk audio recording.
 */
export function useChunkedTranscription(opts: {
  sessionId: string;
  startEpoch: number; // ms epoch when the interview clock started
  candidateToken?: string;
  enabled: boolean;
}) {
  const { sessionId, startEpoch, candidateToken, enabled } = opts;
  const { localParticipant } = useLocalParticipant();

  const lastSentTextRef = useRef<string>("");
  const lastSentTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || !localParticipant) return;

    let isDestroyed = false;
    let recognition: any = null;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;
    let speechEngineFailed = false;

    // Fallback MediaRecorder state
    let recorder: MediaRecorder | null = null;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    let activeMediaTrack: MediaStreamTrack | null = null;

    const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

    // Send recognized text directly (Instant, Zero API Cost)
    async function postText(text: string, segStartEpoch: number, segEndEpoch: number) {
      const clean = text.trim();
      if (!clean || clean.length < 2) return;

      const now = Date.now();
      // Deduplicate rapid repeat triggers
      if (
        clean.toLowerCase() === lastSentTextRef.current.toLowerCase() &&
        now - lastSentTimeRef.current < 3500
      ) {
        return;
      }

      lastSentTextRef.current = clean;
      lastSentTimeRef.current = now;

      const startMs = Math.max(0, segStartEpoch - startEpoch);
      const endMs = Math.max(startMs + 500, segEndEpoch - startEpoch);

      try {
        await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: clean,
            sessionId,
            startMs,
            endMs,
            candidateToken: candidateToken || undefined,
          }),
        });
      } catch {
        /* ignore network hiccups */
      }
    }

    // Send audio blob fallback (MediaRecorder)
    async function postAudio(blob: Blob, segStartEpoch: number, extension: string) {
      if (blob.size < 2000) return;
      const startMs = Math.max(0, segStartEpoch - startEpoch);
      const endMs = Date.now() - startEpoch;
      const form = new FormData();
      form.append("audio", blob, `chunk.${extension}`);
      form.append("sessionId", sessionId);
      form.append("startMs", String(startMs));
      form.append("endMs", String(endMs));
      if (candidateToken) form.append("candidateToken", candidateToken);
      try {
        await fetch("/api/transcribe", { method: "POST", body: form });
      } catch {
        /* network hiccup */
      }
    }

    // -------------------------------------------------------------
    // 1. Browser Web Speech Recognition Engine
    // -------------------------------------------------------------
    function isMicEnabled() {
      const pub = localParticipant?.getTrackPublication(Track.Source.Microphone);
      return Boolean(pub && pub.track && !pub.isMuted && pub.track.mediaStreamTrack?.readyState === "live");
    }

    function initWebSpeechEngine() {
      if (typeof window === "undefined" || speechEngineFailed || isDestroyed) return false;

      const win = window as IWindowWithSpeech;
      const SpeechRecognitionClass = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechRecognitionClass) return false;

      try {
        recognition = new SpeechRecognitionClass();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.lang = typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-US";

        let phraseStartEpoch = Date.now();

        recognition.onstart = () => {
          phraseStartEpoch = Date.now();
        };

        recognition.onresult = (event: any) => {
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            if (result && result.isFinal) {
              const text = result[0]?.transcript || "";
              const phraseEndEpoch = Date.now();
              if (text.trim()) {
                void postText(text, phraseStartEpoch, phraseEndEpoch);
              }
              phraseStartEpoch = phraseEndEpoch;
            }
          }
        };

        recognition.onerror = (event: any) => {
          const err = event?.error;
          // Non-fatal speech errors (silence / network delay) — let onend auto-restart
          if (err === "no-speech" || err === "network") {
            return;
          }
          // Permission / device denial — fallback to MediaRecorder
          if (err === "not-allowed" || err === "service-not-allowed" || err === "audio-capture") {
            console.warn("[transcription] Browser Speech Recognition unavailable:", err);
            speechEngineFailed = true;
            try {
              recognition?.abort();
            } catch {
              /* ignore */
            }
            recognition = null;
            startMediaRecorderFallback();
          }
        };

        recognition.onend = () => {
          recognition = null;
          // Auto-restart loop optimized for iOS Safari & Android Chrome
          if (!isDestroyed && !speechEngineFailed && enabled) {
            if (restartTimer) clearTimeout(restartTimer);
            restartTimer = setTimeout(() => {
              if (!isDestroyed && isMicEnabled()) {
                startSpeechRecognition();
              }
            }, 300);
          }
        };

        return true;
      } catch (err) {
        console.warn("[transcription] Web Speech init failed, falling back to MediaRecorder:", err);
        speechEngineFailed = true;
        recognition = null;
        return false;
      }
    }

    function startSpeechRecognition() {
      if (isDestroyed || speechEngineFailed || !enabled) return;
      if (!isMicEnabled()) return;

      if (!recognition) {
        const ok = initWebSpeechEngine();
        if (!ok) {
          startMediaRecorderFallback();
          return;
        }
      }

      try {
        recognition.start();
      } catch (err: any) {
        // Recognition might already be running
        if (err?.name !== "InvalidStateError") {
          console.warn("[transcription] SpeechRecognition start warning:", err);
        }
      }
    }

    function stopSpeechRecognition() {
      if (restartTimer) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          /* ignore */
        }
      }
    }

    // -------------------------------------------------------------
    // 2. MediaRecorder Audio Chunking Fallback
    // -------------------------------------------------------------
    function safeStopRecorder() {
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          /* ignore */
        }
      }
    }

    function cleanupActiveTrack() {
      if (activeMediaTrack) {
        try {
          activeMediaTrack.removeEventListener("ended", handleTrackEnded);
        } catch {
          /* ignore */
        }
        activeMediaTrack = null;
      }
    }

    function handleTrackEnded() {
      safeStopRecorder();
    }

    function startMediaRecorderFallback() {
      if (isDestroyed || !enabled) return;
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }

      cleanupActiveTrack();

      const pub = localParticipant.getTrackPublication(Track.Source.Microphone);
      const mediaTrack = pub?.track?.mediaStreamTrack;

      if (!mediaTrack || mediaTrack.readyState !== "live") {
        stopTimer = setTimeout(startMediaRecorderFallback, 800);
        return;
      }

      activeMediaTrack = mediaTrack;
      activeMediaTrack.addEventListener("ended", handleTrackEnded, { once: true });

      const stream = new MediaStream([mediaTrack]);
      const chunks: BlobPart[] = [];
      const segStartEpoch = Date.now();

      let actualMimeType = mime || "audio/webm";
      try {
        recorder = mime
          ? new MediaRecorder(stream, { mimeType: mime })
          : new MediaRecorder(stream);
        actualMimeType = recorder.mimeType || actualMimeType;
      } catch (err) {
        console.warn("[transcription] Failed to create MediaRecorder fallback:", err);
        cleanupActiveTrack();
        stopTimer = setTimeout(startMediaRecorderFallback, 800);
        return;
      }

      let extension = "webm";
      const m = actualMimeType.toLowerCase();
      if (m.includes("mp4") || m.includes("aac") || m.includes("m4a")) {
        extension = "mp4";
      } else if (m.includes("ogg")) {
        extension = "ogg";
      } else if (m.includes("wav")) {
        extension = "wav";
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        cleanupActiveTrack();
        const currentChunks = [...chunks];
        chunks.length = 0;
        recorder = null;

        if (currentChunks.length > 0) {
          try {
            const blob = new Blob(currentChunks, { type: actualMimeType });
            void postAudio(blob, segStartEpoch, extension);
          } catch {
            /* ignore */
          }
        }

        if (!isDestroyed) {
          if (!mediaTrack || mediaTrack.readyState !== "live") {
            stopTimer = setTimeout(startMediaRecorderFallback, 600);
          } else {
            startMediaRecorderFallback();
          }
        }
      };

      try {
        recorder.start();
      } catch (err) {
        console.warn("[transcription] MediaRecorder start deferred:", err);
        cleanupActiveTrack();
        recorder = null;
        if (!isDestroyed) {
          stopTimer = setTimeout(startMediaRecorderFallback, 800);
        }
        return;
      }

      stopTimer = setTimeout(() => {
        safeStopRecorder();
      }, CHUNK_MS);
    }

    // -------------------------------------------------------------
    // Lifecycle & Track Event Listeners
    // -------------------------------------------------------------
    const onLocalTrackPublished = (publication: LocalTrackPublication) => {
      if (publication.source === Track.Source.Microphone) {
        if (!speechEngineFailed) {
          if (restartTimer) clearTimeout(restartTimer);
          restartTimer = setTimeout(startSpeechRecognition, 200);
        } else if (!recorder || recorder.state === "inactive") {
          if (stopTimer) clearTimeout(stopTimer);
          stopTimer = setTimeout(startMediaRecorderFallback, 300);
        }
      }
    };

    const onLocalTrackUnpublished = (publication: LocalTrackPublication) => {
      if (publication.source === Track.Source.Microphone) {
        stopSpeechRecognition();
        safeStopRecorder();
      }
    };

    localParticipant.on(ParticipantEvent.LocalTrackPublished, onLocalTrackPublished);
    localParticipant.on(ParticipantEvent.LocalTrackUnpublished, onLocalTrackUnpublished);

    // Bootstrap recognition
    const speechSupported = initWebSpeechEngine();
    if (speechSupported) {
      startSpeechRecognition();
    } else {
      startMediaRecorderFallback();
    }

    return () => {
      isDestroyed = true;
      if (restartTimer) clearTimeout(restartTimer);
      if (stopTimer) clearTimeout(stopTimer);
      localParticipant.off(ParticipantEvent.LocalTrackPublished, onLocalTrackPublished);
      localParticipant.off(ParticipantEvent.LocalTrackUnpublished, onLocalTrackUnpublished);
      stopSpeechRecognition();
      cleanupActiveTrack();
      safeStopRecorder();
      recognition = null;
      recorder = null;
    };
  }, [enabled, localParticipant, sessionId, startEpoch, candidateToken]);
}
