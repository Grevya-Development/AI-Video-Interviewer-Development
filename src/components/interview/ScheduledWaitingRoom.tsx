"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Video,
  Mic,
  MicOff,
  VideoOff,
  Volume2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Lock,
  ArrowRight,
  ShieldCheck,
  CalendarPlus,
  LayoutDashboard,
  Loader2,
} from "lucide-react";
import { formatScheduledDateTime } from "@/components/NewSessionForm";

interface ScheduledWaitingRoomProps {
  jobTitle: string;
  scheduledAt: string | Date;
  candidateToken?: string;
  sessionId?: string;
  onUnlocked?: () => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function calculateTimeRemaining(targetDate: Date): TimeRemaining {
  const total = targetDate.getTime() - Date.now();
  if (total <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  return { days, hours, minutes, seconds, isPast: false };
}

export function ScheduledWaitingRoom({
  jobTitle,
  scheduledAt,
  candidateToken,
  sessionId,
  onUnlocked,
}: ScheduledWaitingRoomProps) {
  const router = useRouter();
  const targetDate = useMemo(() => new Date(scheduledAt), [scheduledAt]);
  const [mounted, setMounted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: false,
  });

  // Hardware Preflight State
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Countdown Interval & Client Hydration
  useEffect(() => {
    setMounted(true);
    const initial = calculateTimeRemaining(targetDate);
    setTimeRemaining(initial);

    if (initial.isPast) {
      if (onUnlocked) {
        onUnlocked();
      } else {
        window.location.reload();
      }
      return;
    }

    const timer = setInterval(() => {
      const remaining = calculateTimeRemaining(targetDate);
      setTimeRemaining(remaining);
      if (remaining.isPast) {
        clearInterval(timer);
        if (onUnlocked) {
          onUnlocked();
        } else {
          window.location.reload();
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [targetDate, onUnlocked]);

  // Request hardware preview
  useEffect(() => {
    let localStream: MediaStream | null = null;
    async function initPreview() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        localStream = s;
        setStream(s);
        setCameraActive(true);
        setMicActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }

        // Setup audio level analyzer
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioCtx;
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const source = audioCtx.createMediaStreamSource(s);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateAudio = () => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          animationFrameRef.current = requestAnimationFrame(updateAudio);
        };
        updateAudio();
      } catch (err: any) {
        console.warn("[ScheduledWaitingRoom] Hardware test warning:", err);
        setDeviceError(
          "Could not automatically initialize camera/mic preview. Please ensure browser permissions are granted."
        );
      }
    }

    initPreview();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleVideo = () => {
    if (stream) {
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.enabled = !vTrack.enabled;
        setCameraActive(vTrack.enabled);
      }
    }
  };

  const toggleAudio = () => {
    if (stream) {
      const aTrack = stream.getAudioTracks()[0];
      if (aTrack) {
        aTrack.enabled = !aTrack.enabled;
        setMicActive(aTrack.enabled);
      }
    }
  };

  const handleAddToDashboard = async () => {
    setIsSaving(true);
    try {
      const token = candidateToken || sessionId;
      if (token) {
        await fetch("/api/candidate/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
      }
      setSaveSuccess(true);
      setTimeout(() => {
        window.location.href = "/candidate/dashboard";
      }, 400);
    } catch (err) {
      console.error("[ScheduledWaitingRoom] Save error:", err);
      window.location.href = "/candidate/dashboard";
    } finally {
      setIsSaving(false);
    }
  };

  const formattedDateTime = formatScheduledDateTime(targetDate);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Header Bar */}
      <header className="mx-auto w-full max-w-5xl flex items-center justify-between py-2 border-b border-[#E8E4DD] dark:border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-[#02A4EF] to-indigo-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
            G
          </div>
          <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
            Grevya <span className="text-[#02A4EF]">Scheduled Assessment</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/candidate/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-2xs transition-all"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-[#02A4EF]" />
            <span className="hidden sm:inline">Candidate Dashboard</span>
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            <span>Room Locked Until Start</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-5xl my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Col: Countdown & Interview Schedule (7 cols) */}
        <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-1 text-xs font-semibold text-stone-600 dark:text-slate-300 shadow-2xs">
            <Calendar className="h-3.5 w-3.5 text-[#02A4EF]" />
            <span>Scheduled Interview Session</span>
          </div>

          <div>
            <h1 className="font-sans text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {jobTitle}
            </h1>
            <p className="mt-2 text-sm text-stone-500 dark:text-slate-400">
              Your interview is scheduled for{" "}
              <strong suppressHydrationWarning className="text-slate-900 dark:text-white font-semibold">
                {formattedDateTime}
              </strong>
              . This room will automatically unlock for candidates when the scheduled time arrives.
            </p>
          </div>

          {/* Countdown Clock Grid */}
          <div className="grid grid-cols-4 gap-2 sm:gap-3.5 pt-2">
            {[
              { label: "Days", val: timeRemaining.days },
              { label: "Hours", val: timeRemaining.hours },
              { label: "Minutes", val: timeRemaining.minutes },
              { label: "Seconds", val: timeRemaining.seconds },
            ].map((unit, idx) => (
              <div
                key={idx}
                className="flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-2xs"
              >
                <span
                  suppressHydrationWarning
                  className="font-mono text-2xl sm:text-4xl font-extrabold text-[#02A4EF] tabular-nums"
                >
                  {mounted ? String(unit.val).padStart(2, "0") : "00"}
                </span>
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-slate-500 mt-1">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>

          {/* Guidelines & Advice Card */}
          <div className="rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 sm:p-5 text-xs text-stone-600 dark:text-slate-400 space-y-2 text-left">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Pre-Interview Checklist</span>
            </div>
            <ul className="space-y-1.5 list-disc list-inside">
              <li>Ensure you are in a quiet, well-lit private environment.</li>
              <li>Test your webcam and microphone using the live preview on the right.</li>
              <li>Keep this tab open; you will be admitted automatically when the timer reaches zero.</li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (calculateTimeRemaining(targetDate).isPast) {
                  window.location.reload();
                } else {
                  setTimeRemaining(calculateTimeRemaining(targetDate));
                }
              }}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-6 py-3 text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Check In / Refresh Status</span>
            </button>

            <button
              type="button"
              onClick={handleAddToDashboard}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-5 py-3 text-xs font-semibold transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#02A4EF]" />
              ) : saveSuccess ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <CalendarPlus className="h-4 w-4 text-[#02A4EF]" />
              )}
              <span>{saveSuccess ? "Added to Dashboard!" : "Add to Scheduled Meetings"}</span>
            </button>
          </div>
        </div>

        {/* Right Col: Device & Hardware Preflight Check (5 cols) */}
        <div className="lg:col-span-5 rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#02A4EF]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Hardware Preflight Check
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Preview Active
            </span>
          </div>

          {/* Video Preview Box */}
          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-inner flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover -scale-x-100 ${!cameraActive ? "hidden" : ""}`}
            />
            {!cameraActive && (
              <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                <VideoOff className="h-8 w-8" />
                <span>Webcam is currently disabled</span>
              </div>
            )}

            {/* Floating Quick Media Controls */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/70 backdrop-blur-md rounded-full px-3 py-1.5 border border-white/10">
              <button
                type="button"
                onClick={toggleVideo}
                className={`p-2 rounded-full text-white transition cursor-pointer ${
                  cameraActive ? "bg-white/20 hover:bg-white/30" : "bg-red-500"
                }`}
                title={cameraActive ? "Turn off camera" : "Turn on camera"}
              >
                {cameraActive ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={toggleAudio}
                className={`p-2 rounded-full text-white transition cursor-pointer ${
                  micActive ? "bg-white/20 hover:bg-white/30" : "bg-red-500"
                }`}
                title={micActive ? "Mute mic" : "Unmute mic"}
              >
                {micActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Mic Volume Level Meter */}
          <div className="space-y-1.5 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Mic className="h-3.5 w-3.5 text-stone-400" />
                Microphone Input Level
              </span>
              <span className="font-mono text-[11px] text-stone-400">
                {micActive ? `${audioLevel}%` : "Muted"}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 rounded-full ${
                  audioLevel > 70 ? "bg-emerald-500" : audioLevel > 20 ? "bg-[#02A4EF]" : "bg-stone-300 dark:bg-slate-700"
                }`}
                style={{ width: micActive ? `${audioLevel}%` : "0%" }}
              />
            </div>
          </div>

          {/* Device Readiness Status List */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Camera Permission
              </span>
              <span className="font-bold">{cameraActive ? "Connected" : "Disabled"}</span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Microphone Audio
              </span>
              <span className="font-bold">{micActive ? "Active" : "Muted"}</span>
            </div>
          </div>

          {deviceError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{deviceError}</span>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-5xl py-4 border-t border-[#E8E4DD] dark:border-slate-800 text-center text-xs text-stone-400 dark:text-slate-500">
        Powered by Grevya AI Video Interviewer Platform · High-definition WebRTC encrypted session
      </footer>
    </div>
  );
}
