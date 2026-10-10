"use client";

import { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useRoomContext,
  useLocalParticipant,
  useDataChannel,
} from "@livekit/components-react";
import { LocalVideoTrack, Track, RoomEvent, ConnectionState } from "livekit-client";
import {
  Loader2,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  ScreenShare,
  ScreenShareOff,
  PhoneOff,
  Clock,
  Maximize,
  ShieldAlert,
  Lock,
  CheckCircle2,
  Monitor,
  Camera,
  AlertCircle,
  Sparkles,
  UserX,
  Radio,
  Ban,
  Subtitles,
} from "lucide-react";
import { VideoGrid } from "./VideoGrid";
import { useChunkedTranscription } from "./useChunkedTranscription";
import { TranscriptFeed } from "./TranscriptFeed";
import { MediaDeviceSelectButton } from "./MediaDeviceSelectButton";
import { Brand } from "@/components/Brand";
import type { TokenResponse, SessionPolicy } from "./types";

function fmt(ms: number) {
  const neg = ms < 0;
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${neg ? "-" : ""}${h > 0 ? pad(h) + ":" : ""}${pad(m)}:${pad(s)}`;
}

export function CandidateRoom({
  candidateToken,
  jobTitle,
  sessionId,
  policy,
}: {
  candidateToken: string;
  jobTitle: string;
  sessionId: string;
  policy?: SessionPolicy;
}) {
  const effectivePolicy: SessionPolicy = {
    maxCandidates: policy?.maxCandidates ?? null,
    requireAdmit: policy?.requireAdmit ?? false,
    allowedEmails: policy?.allowedEmails ?? null,
    screenShareRequirement: policy?.screenShareRequirement ?? "OPTIONAL",
    cameraRequirement: policy?.cameraRequirement ?? "MANDATORY",
    micRequirement: policy?.micRequirement ?? "MANDATORY",
    fullscreenRequirement: policy?.fullscreenRequirement ?? "MANDATORY",
  };

  const [conn, setConn] = useState<TokenResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const startEpochRef = useRef<number>(0);

  // Setup Checklist States
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [screenSkipped, setScreenSkipped] = useState(false);

  const [mediaGranted, setMediaGranted] = useState(false);
  const [mediaSkipped, setMediaSkipped] = useState(false);

  const [fullscreenActive, setFullscreenActive] = useState(false);
  const [fullscreenSkipped, setFullscreenSkipped] = useState(false);

  const [stepError, setStepError] = useState<string | null>(null);

  // Camera preview ref in lobby
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Check fullscreen state in lobby
  useEffect(() => {
    function handleFsChange() {
      setFullscreenActive(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Prevent outer window scrolling when joined in room to fit 100% in viewport
  useEffect(() => {
    if (!joined) return;
    const origHtmlOverflow = document.documentElement.style.overflow;
    const origBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.style.overflow = origHtmlOverflow;
      document.body.style.overflow = origBodyOverflow;
    };
  }, [joined]);

  // Step 1: Screen Share
  async function handleRequestScreenShare() {
    setStepError(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" } as any,
        audio: false,
      });

      if (stream.getVideoTracks().length > 0) {
        setScreenStream(stream);
        setScreenSkipped(false);
        stream.getVideoTracks()[0].onended = () => {
          setScreenStream(null);
        };
      }
    } catch (err: any) {
      console.warn("Screen share error:", err);
      setStepError(
        err.name === "NotAllowedError"
          ? "Screen share permission was declined. Please share your entire screen."
          : "Could not start screen share. Please choose your entire screen."
      );
    }
  }

  // Step 2: Camera & Microphone
  async function handleRequestMedia() {
    setStepError(null);
    try {
      const needVideo = effectivePolicy.cameraRequirement !== "NOT_ALLOWED";
      const needAudio = effectivePolicy.micRequirement !== "NOT_ALLOWED";

      const stream = await navigator.mediaDevices.getUserMedia({
        video: needVideo ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        audio: needAudio ? true : false,
      });

      cameraStreamRef.current = stream;
      setMediaGranted(true);
      setMediaSkipped(false);

      if (videoPreviewRef.current && needVideo) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.muted = true;
        videoPreviewRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn("Media permission error:", err);
      setStepError(
        "Camera or Microphone permission was denied. Please allow access in your browser."
      );
    }
  }

  // Sync lobby video preview
  useEffect(() => {
    if (mediaGranted && videoPreviewRef.current && cameraStreamRef.current) {
      if (videoPreviewRef.current.srcObject !== cameraStreamRef.current) {
        videoPreviewRef.current.srcObject = cameraStreamRef.current;
      }
      videoPreviewRef.current.muted = true;
      videoPreviewRef.current.play().catch(() => {});
    }
  }, [mediaGranted]);

  // Step 3: Full Screen
  async function handleRequestFullscreen() {
    setStepError(null);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFullscreenActive(true);
        setFullscreenSkipped(false);
      }
    } catch (err) {
      console.warn("Fullscreen request error:", err);
      setStepError("Please allow full screen mode to continue.");
    }
  }

  // Check mandatory conditions based on policy
  const isScreenMandatory = effectivePolicy.screenShareRequirement === "MANDATORY";
  const isMediaMandatory =
    effectivePolicy.cameraRequirement === "MANDATORY" ||
    effectivePolicy.micRequirement === "MANDATORY";
  const isFullscreenMandatory = effectivePolicy.fullscreenRequirement === "MANDATORY";

  const mandatorySteps: ("screen" | "media" | "fullscreen")[] = [];
  if (isScreenMandatory) mandatorySteps.push("screen");
  if (isMediaMandatory) mandatorySteps.push("media");
  if (isFullscreenMandatory) mandatorySteps.push("fullscreen");

  const screenShared = Boolean(
    screenStream &&
      screenStream.getVideoTracks().length > 0 &&
      screenStream.getVideoTracks()[0].readyState === "live"
  );

  const screenSatisfied = !isScreenMandatory || screenShared;
  const mediaSatisfied = !isMediaMandatory || mediaGranted;
  const fullscreenSatisfied = !isFullscreenMandatory || fullscreenActive;

  const allCompleted = screenSatisfied && mediaSatisfied && fullscreenSatisfied;

  // Final Action: Join the Meeting
  async function handleJoinRoom() {
    if (!allCompleted) {
      setStepError("Please complete all mandatory checks before joining.");
      return;
    }

    setJoining(true);
    setStepError(null);

    // Stop local preview camera tracks so LiveKit can take over
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
    }

    startEpochRef.current = Date.now();
    try {
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateToken }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "Join failed");
      setConn(data);
      setJoined(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Join failed");
    } finally {
      setJoining(false);
    }
  }

  if (error)
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-red-600">
        {error}
      </div>
    );

  // Pre-join Lobby with Dynamic Setup Checklist (Mandatory items only)
  if (!joined || !conn)
    return (
      <div className="min-h-[calc(100dvh-56px)] bg-[#FAF9F6] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-4 select-none">
        <div className="max-w-xl w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden p-6 md:p-8">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <Brand size="lg" />
            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">{jobTitle}</h1>
            <p className="mt-1.5 text-xs md:text-sm text-slate-600 dark:text-slate-300">
              {mandatorySteps.length > 0
                ? "Complete the mandatory requirements below before entering."
                : "You are ready to join your interview."}
            </p>
          </div>

          {/* Error Banner */}
          {stepError && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{stepError}</span>
            </div>
          )}

          {/* Setup Steps Checklist (Mandatory Only) */}
          <div className="mt-6 flex flex-col gap-3">
            {/* Screen Share (Only if Mandatory) */}
            {isScreenMandatory && (
              <div
                className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                  screenShared
                    ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-sm ${
                      screenShared
                        ? "bg-emerald-600 text-white"
                        : "bg-blue-600 text-white"
                    }`}
                  >
                    {screenShared ? <CheckCircle2 className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{mandatorySteps.indexOf("screen") + 1}. Share Entire Screen</span>
                      <span className="text-[10px] bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400 px-2 py-0.5 rounded-full font-bold">
                        Mandatory
                      </span>
                      {screenShared && (
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                          Screen Captured
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Share your desktop screen for interview integrity.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!screenShared ? (
                    <button
                      type="button"
                      onClick={handleRequestScreenShare}
                      className="btn-primary py-2 px-3.5 text-xs font-semibold shrink-0"
                    >
                      Share Screen
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Ready
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Camera & Microphone (Only if Mandatory) */}
            {isMediaMandatory && (
              <div
                className={`p-4 rounded-2xl border transition-all flex flex-col gap-3 ${
                  mediaGranted
                    ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-sm ${
                        mediaGranted
                          ? "bg-emerald-600 text-white"
                          : "bg-indigo-600 text-white"
                      }`}
                    >
                      {mediaGranted ? <CheckCircle2 className="h-5 w-5" /> : <Camera className="h-5 w-5" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{mandatorySteps.indexOf("media") + 1}. Turn On Camera & Mic</span>
                        <span className="text-[10px] bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400 px-2 py-0.5 rounded-full font-bold">
                          Mandatory
                        </span>
                        {mediaGranted && (
                          <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                            Active
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Enable camera and microphone for video calling.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!mediaGranted ? (
                      <button
                        type="button"
                        onClick={handleRequestMedia}
                        className="btn-secondary py-2 px-3.5 text-xs font-semibold shrink-0"
                      >
                        Enable Devices
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        Ready
                      </span>
                    )}
                  </div>
                </div>

                {/* Camera Preview */}
                {mediaGranted && effectivePolicy.cameraRequirement !== "NOT_ALLOWED" && (
                  <div className="relative w-full h-36 bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center">
                    <video
                      ref={(el) => {
                        (videoPreviewRef as any).current = el;
                        if (el && cameraStreamRef.current && el.srcObject !== cameraStreamRef.current) {
                          el.srcObject = cameraStreamRef.current;
                          el.muted = true;
                          el.play().catch(() => {});
                        }
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="h-full w-full object-cover mirror-video -scale-x-100"
                    />
                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-[11px] text-white font-medium">
                      <Camera className="h-3 w-3 text-emerald-400" />
                      <span>Webcam Preview Active</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Full Screen (Only if Mandatory) */}
            {isFullscreenMandatory && (
              <div
                className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                  fullscreenActive
                    ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-sm ${
                      fullscreenActive
                        ? "bg-emerald-600 text-white"
                        : "bg-purple-600 text-white"
                    }`}
                  >
                    {fullscreenActive ? <CheckCircle2 className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{mandatorySteps.indexOf("fullscreen") + 1}. Enter Full Screen</span>
                      <span className="text-[10px] bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400 px-2 py-0.5 rounded-full font-bold">
                        Mandatory
                      </span>
                      {fullscreenActive && (
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                          Full Screen
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Prevents background distractions during call.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!fullscreenActive ? (
                    <button
                      type="button"
                      onClick={handleRequestFullscreen}
                      className="btn-secondary py-2 px-3.5 text-xs font-semibold shrink-0"
                    >
                      Enter Fullscreen
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Ready
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* If no mandatory steps required */}
            {mandatorySteps.length === 0 && (
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-600 dark:text-slate-300">
                No preliminary device checks required. Click below to enter your interview.
              </div>
            )}
          </div>

          {/* Join Button */}
          <button
            type="button"
            onClick={handleJoinRoom}
            disabled={!allCompleted || joining}
            className={`mt-6 w-full py-3.5 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-all ${
              allCompleted
                ? "bg-brand-600 hover:bg-brand-700 text-white hover:scale-[1.01] active:scale-[0.99] shadow-brand-600/30 cursor-pointer"
                : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed"
            }`}
          >
            {joining ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Connecting to Grevya Interviewer…</span>
              </>
            ) : allCompleted ? (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Join Interview Room</span>
              </>
            ) : (
              <span>Complete mandatory requirements above to join</span>
            )}
          </button>
        </div>
      </div>
    );

  return (
    <LiveKitRoom
      serverUrl={conn.url}
      token={conn.token}
      connect
      audio={false}
      video={false}
      style={{
        height: "calc(100dvh - 3.5rem)",
        maxHeight: "calc(100dvh - 3.5rem)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
      className="!h-[calc(100dvh-3.5rem)] !max-h-[calc(100dvh-3.5rem)] w-full flex flex-col min-h-0 bg-slate-50 dark:bg-[#0B0F17] overflow-hidden select-none"
    >
      <RoomAudioRenderer />
      <CandidateInner
        sessionId={sessionId}
        candidateToken={candidateToken}
        jobTitle={jobTitle}
        startEpoch={startEpochRef.current}
        screenStream={screenStream}
        policy={effectivePolicy}
        initialAdmitted={conn.admitted ?? !effectivePolicy.requireAdmit}
      />
    </LiveKitRoom>
  );
}

function CandidateInner({
  sessionId,
  candidateToken,
  jobTitle,
  startEpoch,
  screenStream,
  policy,
  initialAdmitted,
}: {
  sessionId: string;
  candidateToken: string;
  jobTitle: string;
  startEpoch: number;
  screenStream: MediaStream | null;
  policy: SessionPolicy;
  initialAdmitted: boolean;
}) {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const { send: sendProctoring } = useDataChannel("proctoring");

  // Admission & Ejection States
  const [isAdmitted, setIsAdmitted] = useState<boolean>(initialAdmitted);
  const [isKicked, setIsKicked] = useState(false);
  const [disconnected, setDisconnected] = useState(false);

  const [now, setNow] = useState(Date.now());
  const [screenLoading, setScreenLoading] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);

  // Full Screen & Screen Share Live Proctoring Monitoring
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isScreenShared, setIsScreenShared] = useState(true);
  const sessionReadyRef = useRef(false);
  const screenTrackPublishedRef = useRef(false);
  const hasInitializedMediaRef = useRef(false);

  // Helper to mark admitted and broadcast metadata update to room
  const markAdmitted = () => {
    setIsAdmitted(true);
    if (localParticipant) {
      try {
        const existing = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
        if (!existing.admitted) {
          localParticipant
            .setMetadata(JSON.stringify({ ...existing, role: "CANDIDATE", admitted: true }))
            .catch(() => {});
        }
      } catch {
        localParticipant
          .setMetadata(JSON.stringify({ role: "CANDIDATE", admitted: true }))
          .catch(() => {});
      }
    }
  };

  // Real-time listener for Admission from Host via Data Channel
  useDataChannel("admission", (msg) => {
    try {
      const decoder = new TextDecoder();
      const data = JSON.parse(decoder.decode(msg.payload));
      if (
        data.type === "ADMIT_ALL" ||
        (data.type === "ADMIT_PARTICIPANT" &&
          (data.identity === localParticipant?.identity ||
            data.identity === `candidate-${sessionId}-${localParticipant?.identity}` ||
            data.identity === candidateToken))
      ) {
        markAdmitted();
      }
    } catch (err) {
      console.warn("Admission message parse error:", err);
    }
  });

  // Real-time listener for LiveKit room participant metadata updates
  useEffect(() => {
    if (!room || !localParticipant) return;
    const checkMeta = () => {
      try {
        const m = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : null;
        if (m?.admitted === true) {
          setIsAdmitted(true);
        }
      } catch {}
    };
    checkMeta();
    room.on(RoomEvent.ParticipantMetadataChanged, checkMeta);
    return () => {
      room.off(RoomEvent.ParticipantMetadataChanged, checkMeta);
    };
  }, [room, localParticipant]);

  // Real-time listener for Kick / Ejection from Host
  useDataChannel("kick", (msg) => {
    try {
      const decoder = new TextDecoder();
      const data = JSON.parse(decoder.decode(msg.payload));
      if (
        data.type === "KICK_PARTICIPANT" &&
        data.targetIdentity === localParticipant?.identity
      ) {
        setIsKicked(true);
        room?.disconnect();
      }
    } catch (err) {
      console.warn("Kick message parse error:", err);
    }
  });

  // Watch room disconnect event
  useEffect(() => {
    if (!room) return;
    const onDisconnect = () => {
      setDisconnected(true);
    };
    room.on(RoomEvent.Disconnected, onDisconnect);
    return () => {
      room.off(RoomEvent.Disconnected, onDisconnect);
    };
  }, [room]);

  // Grace period before displaying blockers inside the room
  useEffect(() => {
    const t = setTimeout(() => {
      sessionReadyRef.current = true;
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  // Publish tracks ONLY ONCE when admitted; keep muted/disabled in waiting room
  useEffect(() => {
    if (!localParticipant) return;

    if (isAdmitted) {
      // Only enable mic/camera on initial admission so manual user mutes are strictly preserved
      if (!hasInitializedMediaRef.current) {
        hasInitializedMediaRef.current = true;
        if (policy.cameraRequirement !== "NOT_ALLOWED") {
          localParticipant.setCameraEnabled(true).catch(() => {});
        }
        if (policy.micRequirement !== "NOT_ALLOWED") {
          localParticipant.setMicrophoneEnabled(true).catch(() => {});
        }
      }

      if (
        screenStream &&
        !screenTrackPublishedRef.current &&
        policy.screenShareRequirement !== "NOT_ALLOWED"
      ) {
        const track = screenStream.getVideoTracks()[0];
        if (track && track.readyState === "live") {
          screenTrackPublishedRef.current = true;
          const localTrack = new LocalVideoTrack(track);
          localParticipant
            .publishTrack(localTrack, {
              source: Track.Source.ScreenShare,
              name: "screen_share",
            })
            .catch((err) => {
              console.warn("Error publishing screen track:", err);
            });
        }
      }
    } else {
      // In waiting room: ensure mic and camera tracks are not enabled/publishing
      hasInitializedMediaRef.current = false;
      localParticipant.setCameraEnabled(false).catch(() => {});
      localParticipant.setMicrophoneEnabled(false).catch(() => {});
    }
  }, [localParticipant, isAdmitted, screenStream, policy]);

  // Fullscreen persistent state ref
  const fullscreenStateRef = useRef<boolean | null>(null);
  const isInitialFullscreenCheckRef = useRef<boolean>(true);

  // Monitor Full Screen state with candidate name & email telemetry
  useEffect(() => {
    if (!isAdmitted) return;

    const checkFullscreenState = () => {
      const isFs = Boolean(document.fullscreenElement);
      const isVisible = !document.hidden;
      const active = isFs && isVisible;

      if (fullscreenStateRef.current === active) return;
      fullscreenStateRef.current = active;
      setIsFullscreen(active);

      if (isInitialFullscreenCheckRef.current) {
        isInitialFullscreenCheckRef.current = false;
        if (active) return; // Skip initial baseline if candidate joined cleanly in fullscreen
      }

      let candidateEmail: string | null = null;
      let displayName = localParticipant?.name || "";
      try {
        const m = localParticipant?.metadata ? JSON.parse(localParticipant.metadata) : null;
        if (m?.email) candidateEmail = m.email;
        if (m?.displayName && !displayName) displayName = m.displayName;
      } catch {}
      if (!displayName) displayName = candidateEmail || "Candidate";

      try {
        const encoder = new TextEncoder();
        const payload = encoder.encode(
          JSON.stringify({
            type: active ? "FULLSCREEN_ENTER" : "FULLSCREEN_EXIT",
            candidateName: displayName,
            candidateEmail: candidateEmail,
            candidateIdentity: localParticipant?.identity,
            timestamp: Date.now(),
          })
        );
        if (room && room.state === ConnectionState.Connected) {
          Promise.resolve(sendProctoring(payload, { reliable: true })).catch((err) => {
            console.warn("Failed to publish proctoring data:", err);
          });
        }
      } catch (err) {
        console.warn("Failed to publish proctoring data:", err);
      }

      if (policy.fullscreenRequirement === "MANDATORY" || policy.fullscreenRequirement !== "NOT_ALLOWED") {
        const elapsedMs = Math.max(0, Date.now() - startEpoch);
        const labelText = active
          ? `${displayName}${candidateEmail ? ` (${candidateEmail})` : ""} returned to full screen mode`
          : `${displayName}${candidateEmail ? ` (${candidateEmail})` : ""} exited full screen mode`;

        fetch(`/api/sessions/${sessionId}/flags`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            timestampMs: Math.floor(elapsedMs),
            label: labelText,
            candidateToken,
          }),
        }).catch(() => {});
      }
    };

    // Initial check
    checkFullscreenState();

    document.addEventListener("fullscreenchange", checkFullscreenState);
    document.addEventListener("webkitfullscreenchange", checkFullscreenState);
    document.addEventListener("visibilitychange", checkFullscreenState);
    window.addEventListener("blur", checkFullscreenState);
    window.addEventListener("focus", checkFullscreenState);

    return () => {
      document.removeEventListener("fullscreenchange", checkFullscreenState);
      document.removeEventListener("webkitfullscreenchange", checkFullscreenState);
      document.removeEventListener("visibilitychange", checkFullscreenState);
      window.removeEventListener("blur", checkFullscreenState);
      window.removeEventListener("focus", checkFullscreenState);
    };
  }, [room, localParticipant, sendProctoring, sessionId, startEpoch, candidateToken, policy.fullscreenRequirement, isAdmitted]);

  // Monitor Screen Share state
  useEffect(() => {
    if (!localParticipant || !isAdmitted) return;
    const isSharing = localParticipant.isScreenShareEnabled;
    setIsScreenShared(isSharing);

    if (sessionReadyRef.current && policy.screenShareRequirement === "MANDATORY") {
      let candidateEmail: string | null = null;
      let displayName = localParticipant?.name || "";
      try {
        const m = localParticipant?.metadata ? JSON.parse(localParticipant.metadata) : null;
        if (m?.email) candidateEmail = m.email;
        if (m?.displayName && !displayName) displayName = m.displayName;
      } catch {}
      if (!displayName) displayName = candidateEmail || "Candidate";

      try {
        const encoder = new TextEncoder();
        const payload = encoder.encode(
          JSON.stringify({
            type: isSharing ? "SCREENSHARE_RESTORED" : "SCREENSHARE_STOPPED",
            candidateName: displayName,
            candidateEmail: candidateEmail,
            candidateIdentity: localParticipant?.identity,
            timestamp: Date.now(),
          })
        );
        if (room && room.state === ConnectionState.Connected) {
          Promise.resolve(sendProctoring(payload, { reliable: true })).catch(() => {});
        }
      } catch {}

      const elapsedMs = Math.max(0, Date.now() - startEpoch);
      const labelText = isSharing
        ? `${displayName}${candidateEmail ? ` (${candidateEmail})` : ""} restored screen sharing`
        : `${displayName}${candidateEmail ? ` (${candidateEmail})` : ""} stopped sharing screen`;

      fetch(`/api/sessions/${sessionId}/flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestampMs: Math.floor(elapsedMs),
          label: labelText,
          candidateToken,
        }),
      }).catch(() => {});
    }
  }, [room, localParticipant?.isScreenShareEnabled, localParticipant, sendProctoring, policy.screenShareRequirement, isAdmitted, sessionId, startEpoch, candidateToken]);

  // Candidate transcription
  useChunkedTranscription({
    sessionId,
    startEpoch,
    candidateToken,
    enabled: !disconnected && isAdmitted && !isKicked,
  });

  const [blink, setBlink] = useState(true);
  useEffect(() => {
    const t = setInterval(() => {
      setBlink((b) => !b);
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const elapsed = now - startEpoch;

  // Ejected / Kicked Screen
  if (isKicked) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-900 dark:text-white select-none">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 mb-4 border border-red-500/30 shadow-lg shadow-red-500/10">
          <UserX className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Removed from Session</h1>
        <p className="mt-2.5 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          You have been removed from this interview session by the host. Please reach out to your recruiter if you need assistance.
        </p>
      </div>
    );
  }

  // Waiting Room (Knocking before Host Admits)
  if (!isAdmitted) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-900 dark:text-white select-none">
        <div className="relative mb-6">
          <div className="h-20 w-20 rounded-3xl bg-brand-500/15 border border-brand-500/30 flex items-center justify-center text-brand-600 dark:text-brand-400 shadow-xl shadow-brand-500/10">
            <Radio className="h-9 w-9 animate-pulse" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Waiting Room</h1>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          You have successfully checked in for <span className="text-slate-900 dark:text-white font-semibold">{jobTitle}</span>.
          The interviewer has been notified and will admit you into the room shortly.
        </p>

        <div className="mt-6 flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 shadow-xs">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Device check passed • Waiting for host approval</span>
        </div>
      </div>
    );
  }

  if (disconnected) {
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col items-center justify-center bg-slate-50 dark:bg-[#0B0F17] px-6 text-center text-slate-800 dark:text-slate-200">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 mb-4 shadow-lg shadow-emerald-500/10">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">This interview has ended</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-md text-sm leading-relaxed">
          Thank you for completing your interview session for <span className="font-semibold text-slate-900 dark:text-white">{jobTitle}</span>. Your assessment status has been updated.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <a
            href="/candidate/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] px-6 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-95 cursor-pointer"
          >
            <span>Return to Candidate Dashboard</span>
          </a>
        </div>
      </div>
    );
  }

  const micOn = localParticipant?.isMicrophoneEnabled ?? false;
  const camOn = localParticipant?.isCameraEnabled ?? false;
  const screenOn = localParticipant?.isScreenShareEnabled ?? false;

  const toggleScreenShare = async () => {
    if (screenLoading || !localParticipant) return;
    setScreenLoading(true);
    try {
      await localParticipant.setScreenShareEnabled(!screenOn);
    } catch (err) {
      console.error("Screen share error:", err);
    } finally {
      setScreenLoading(false);
    }
  };

  const handleLeave = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    room?.disconnect();
    setDisconnected(true);
  };

  return (
    <div
      style={{ height: "100%", maxHeight: "100%" }}
      className="flex-1 h-full max-h-full w-full flex flex-col min-h-0 overflow-hidden bg-slate-50 dark:bg-[#0B0F17] relative select-none"
    >
      {/* 1. Mandatory Fullscreen Blocker */}
      {policy.fullscreenRequirement === "MANDATORY" && !isFullscreen && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md px-6 text-center text-white animate-in fade-in duration-200">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 shadow-lg mb-5">
            <ShieldAlert className="h-8 w-8 animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold text-white">Full Screen Mode Required</h2>
          <p className="mt-2.5 max-w-md text-sm text-slate-300 leading-relaxed">
            You have exited full screen. To continue your interview, please return to full screen mode.
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                if (!document.fullscreenElement) {
                  await document.documentElement.requestFullscreen();
                }
              } catch {}
            }}
            className="mt-6 flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 px-6 py-3 text-sm font-bold text-white shadow-lg cursor-pointer"
          >
            <Maximize className="h-4 w-4" />
            <span>Re-enter Full Screen</span>
          </button>
        </div>
      )}

      {/* 2. Mandatory Screen Share Blocker */}
      {policy.screenShareRequirement === "MANDATORY" && isFullscreen && !isScreenShared && sessionReadyRef.current && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md px-6 text-center text-white animate-in fade-in duration-200">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/20 border border-blue-500/40 text-blue-400 shadow-lg mb-5">
            <Monitor className="h-8 w-8 animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold text-white">Screen Sharing Required</h2>
          <p className="mt-2.5 max-w-md text-sm text-slate-300 leading-relaxed">
            Screen sharing was paused or stopped. You must keep your screen shared during this session.
          </p>
          <button
            type="button"
            onClick={async () => {
              if (localParticipant) {
                await localParticipant.setScreenShareEnabled(true).catch(() => {});
                setIsScreenShared(true);
              }
            }}
            className="mt-6 flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-lg cursor-pointer"
          >
            <Monitor className="h-4 w-4" />
            <span>Share Screen Now</span>
          </button>
        </div>
      )}

      {/* 3. Main Stage */}
      <div className="flex-1 min-h-0 max-h-full w-full flex overflow-hidden p-1.5 sm:p-2.5 relative">
        <div className="flex-1 min-h-0 min-w-0 w-full flex flex-col items-center justify-center relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950">
          {/* Top Status */}
          <div className="absolute top-2.5 left-2.5 z-30 pointer-events-auto flex sm:hidden items-center gap-2">
            <div className="flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 px-2.5 py-1 rounded-full shadow-2xs text-slate-700 dark:text-slate-200">
              <Clock className="h-3 w-3 text-slate-500 dark:text-slate-400" />
              <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {fmt(elapsed)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 px-2.5 py-1 rounded-full shadow-2xs text-[10px] font-semibold text-slate-700 dark:text-slate-200">
              <span
                className={`h-2 w-2 rounded-full bg-red-500 transition-opacity ${
                  blink ? "opacity-100" : "opacity-30"
                }`}
              />
              <span>Rec</span>
            </div>
          </div>

          <VideoGrid />

          {/* Floating Netflix-Style Subtitles (CC) Overlay */}
          {showCaptions && (
            <div className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 w-full max-w-2xl px-4 pointer-events-none flex justify-center">
              <TranscriptFeed
                sessionId={sessionId}
                initial={[]}
                jobTitle={jobTitle}
                onClose={() => setShowCaptions(false)}
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. Bottom Control Bar */}
      <footer className="h-14 shrink-0 w-full bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 sm:px-4 md:px-6 flex items-center justify-between z-30 shadow-xs gap-1 sm:gap-2 md:gap-3">
        <div className="hidden sm:flex items-center gap-1.5 sm:gap-3 min-w-0">
          <span className="hidden lg:inline-block text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[160px] truncate bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md">
            {jobTitle}
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2 py-1 sm:px-2.5 rounded-md shadow-2xs">
            <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-500 dark:text-slate-400" />
            <span className="font-mono text-[11px] sm:text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {fmt(elapsed)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span
              className={`h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-red-500 transition-opacity ${
                blink ? "opacity-100" : "opacity-30"
              }`}
            />
            <span className="hidden sm:inline">Recording active</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 sm:gap-3 mx-auto sm:mx-0">
          {policy.micRequirement !== "NOT_ALLOWED" && (
            <MediaDeviceSelectButton
              kind="audioinput"
              enabled={micOn}
              onToggle={() => localParticipant?.setMicrophoneEnabled(!micOn)}
            />
          )}

          {policy.cameraRequirement !== "NOT_ALLOWED" && (
            <MediaDeviceSelectButton
              kind="videoinput"
              enabled={camOn}
              onToggle={() => localParticipant?.setCameraEnabled(!camOn)}
            />
          )}

          {policy.screenShareRequirement !== "NOT_ALLOWED" && (
            <button
              onClick={toggleScreenShare}
              disabled={screenLoading}
              className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full transition-all duration-200 shadow-sm shrink-0 ${
                screenOn
                  ? "bg-blue-600 text-white hover:bg-blue-700 ring-2 ring-blue-400"
                  : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700"
              }`}
              title={screenOn ? "Stop presenting screen" : "Present now (Screen Share)"}
            >
              {screenOn ? <ScreenShareOff className="h-4 w-4 sm:h-5 sm:w-5" /> : <ScreenShare className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
          )}

          {/* Subtitles (CC) Toggle Button */}
          <button
            type="button"
            onClick={() => setShowCaptions(!showCaptions)}
            className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full transition-all duration-200 shadow-sm shrink-0 cursor-pointer ${
              showCaptions
                ? "bg-brand-600 text-white hover:bg-brand-700 ring-2 ring-brand-400"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700"
            }`}
            title={showCaptions ? "Turn off subtitles (CC)" : "Turn on subtitles (CC)"}
          >
            <Subtitles className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          <button
            onClick={() => setShowLeaveConfirm(true)}
            className="flex items-center justify-center gap-1.5 h-10 w-10 sm:h-12 sm:w-auto sm:px-5 rounded-full bg-red-600 hover:bg-red-700 text-white font-semibold text-xs transition-all shadow-md active:scale-95 shrink-0"
            title="Leave Meeting"
          >
            <PhoneOff className="h-4 w-4" />
            <span className="hidden sm:inline">Leave call</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 sm:gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-2xs">
            <Lock className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">Proctored Session</span>
            <span className="sm:hidden">Active</span>
          </div>
        </div>
      </footer>

      {/* Leave Modal */}
      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLeaveConfirm(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                <PhoneOff className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Leave the interview?
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Are you sure you want to leave this session?
                </p>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    onClick={() => setShowLeaveConfirm(false)}
                    className="btn-ghost text-xs font-semibold"
                  >
                    Stay in meeting
                  </button>
                  <button
                    onClick={handleLeave}
                    className="btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2"
                  >
                    Yes, Leave Call
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
