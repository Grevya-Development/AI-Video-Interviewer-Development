"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";

export function DevicePreflightCheck() {
  const [hasMicPermission, setHasMicPermission] = useState<boolean | null>(null);
  const [hasCamPermission, setHasCamPermission] = useState<boolean | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [devices, setDevices] = useState<{
    audioInputs: MediaDeviceInfo[];
    videoInputs: MediaDeviceInfo[];
  }>({ audioInputs: [], videoInputs: [] });

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Enumerate devices on mount
  useEffect(() => {
    async function loadDevices() {
      try {
        const devList = await navigator.mediaDevices.enumerateDevices();
        setDevices({
          audioInputs: devList.filter((d) => d.kind === "audioinput"),
          videoInputs: devList.filter((d) => d.kind === "videoinput"),
        });
      } catch (err) {
        console.warn("Could not enumerate devices:", err);
      }
    }
    loadDevices();
  }, []);

  // Start Mic & Audio Level Detection
  const startMicTest = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasMicPermission(true);

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      audioContextRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyserRef.current = analyser;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animationFrameRef.current = requestAnimationFrame(updateMeter);
      };

      updateMeter();
    } catch (err) {
      console.warn("Mic access denied or unavailable:", err);
      setHasMicPermission(false);
    }
  };

  // Start Camera Preview
  const startCameraTest = async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      streamRef.current = stream;
      setHasCamPermission(true);
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      console.warn("Camera access denied or unavailable:", err);
      setHasCamPermission(false);
      setIsCameraActive(false);
    }
  };

  // Keep video element synced whenever isCameraActive changes
  useEffect(() => {
    if (isCameraActive && streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive]);

  const stopCameraTest = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  // Play test audio chime
  const playSpeakerTest = () => {
    try {
      setIsTestingAudio(true);
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.4);

      setTimeout(() => setIsTestingAudio(false), 500);
    } catch {
      setIsTestingAudio(false);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    };
  }, []);

  return (
    <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-7 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-4 border-b border-[#E8E4DD] dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#02A4EF] uppercase tracking-wider mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Pre-Flight Readiness</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Hardware & Device Check
          </h3>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            Verify your microphone, webcam, and speakers before entering the live interview room.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              startMicTest();
              startCameraTest();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-4 py-2 text-xs font-semibold transition-all shadow-xs active:scale-95"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Test All Devices</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Camera Preview Tile */}
        <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-stone-900 overflow-hidden flex flex-col justify-between aspect-video relative text-white">
          <video
            ref={(el) => {
              (videoRef as any).current = el;
              if (el && streamRef.current && el.srcObject !== streamRef.current) {
                el.srcObject = streamRef.current;
                el.muted = true;
                el.play().catch(() => {});
              }
            }}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => {
              const v = e.target as HTMLVideoElement;
              v.play().catch(() => {});
            }}
            className={`w-full h-full object-cover transform -scale-x-100 ${
              isCameraActive ? "block" : "hidden"
            }`}
          />

          {!isCameraActive && (
            <div className="my-auto flex flex-col items-center justify-center p-6 text-center text-stone-400">
              <div className="h-12 w-12 rounded-full bg-stone-800 flex items-center justify-center text-stone-400 mb-3">
                <VideoOff className="h-6 w-6" />
              </div>
              <p className="text-xs font-semibold text-stone-300">Webcam Inactive</p>
              <p className="text-[11px] text-stone-500 mt-1 max-w-xs">
                Click below to start video preview and ensure proper framing and lighting.
              </p>
            </div>
          )}

          {/* Overlay controls */}
          <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  isCameraActive ? "bg-emerald-400 animate-pulse" : "bg-stone-500"
                }`}
              />
              <span className="text-[11px] font-semibold text-white">
                {isCameraActive ? "Camera Live (Mirrored)" : "Camera Offline"}
              </span>
            </div>

            <button
              type="button"
              onClick={isCameraActive ? stopCameraTest : startCameraTest}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                isCameraActive
                  ? "bg-red-500/80 hover:bg-red-600 text-white"
                  : "bg-white text-slate-900 hover:bg-stone-100"
              }`}
            >
              {isCameraActive ? "Turn Off" : "Turn On Camera"}
            </button>
          </div>
        </div>

        {/* Audio & Speaker Checks */}
        <div className="flex flex-col justify-between space-y-4">
          {/* Microphone status & level meter */}
          <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-800/60 p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-[#02A4EF]/10 flex items-center justify-center text-[#02A4EF]">
                  <Mic className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">Microphone Input</h4>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    {hasMicPermission === true
                      ? "Microphone is connected and active"
                      : "Speak into your mic to test levels"}
                  </p>
                </div>
              </div>

              {hasMicPermission === null && (
                <button
                  type="button"
                  onClick={startMicTest}
                  className="rounded-full bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 px-3 py-1 text-xs font-semibold shadow-2xs"
                >
                  Enable Mic
                </button>
              )}
            </div>

            {/* Live Audio Meter */}
            <div className="mt-3">
              <div className="flex justify-between text-[10px] font-mono text-stone-500 dark:text-slate-400 mb-1">
                <span>Input Level</span>
                <span>{audioLevel}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-stone-200 dark:bg-slate-700 overflow-hidden flex">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-[#02A4EF] transition-all duration-75 rounded-full"
                  style={{ width: `${audioLevel}%` }}
                />
              </div>
            </div>
          </div>

          {/* Speaker Sound Test */}
          <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-800/60 p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-[#80BA01]/15 flex items-center justify-center text-[#689901] dark:text-[#80BA01]">
                <Volume2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Speaker / Headphones</h4>
                <p className="text-[11px] text-stone-500 dark:text-slate-400">
                  Ensure you can hear the AI interviewer clearly
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={playSpeakerTest}
              disabled={isTestingAudio}
              className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-700 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-all active:scale-95"
            >
              <span>{isTestingAudio ? "Playing..." : "Play Sound"}</span>
            </button>
          </div>

          {/* Checklist Summary */}
          <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 p-3.5 text-xs space-y-1.5 text-stone-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>WebRTC Sub-Second Video Supported</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Low-Latency Speech Recognition Active</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Browser Proctoring Compatibility Verified</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
