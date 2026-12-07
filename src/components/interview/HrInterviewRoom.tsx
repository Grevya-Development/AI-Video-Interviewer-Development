"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LiveKitRoom,
  useTracks,
  useLocalParticipant,
  useRoomContext,
  useDataChannel,
  RoomAudioRenderer,
  useParticipants,
} from "@livekit/components-react";
import { Track, RoomEvent } from "livekit-client";
import {
  Loader2,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  ScreenShare,
  ScreenShareOff,
  PhoneOff,
  Flag,
  Clock,
  Copy,
  Check,
  HelpCircle,
  FileText,
  X,
  Sparkles,
  MessageSquare,
  Square,
  Subtitles,
  ShieldAlert,
  MoreVertical,
  Users,
  Shield,
  SlidersHorizontal,
  Lock,
} from "lucide-react";
import { VideoGrid } from "./VideoGrid";
import { QuestionSidebar } from "./QuestionSidebar";
import { TranscriptFeed } from "./TranscriptFeed";
import { LiveTranscriptSidebar } from "./LiveTranscriptSidebar";
import { ParticipantsDrawer } from "./ParticipantsDrawer";
import { HostSettingsModal } from "./HostSettingsModal";
import { useChunkedTranscription } from "./useChunkedTranscription";
import { useSilenceDetector } from "./useSilenceDetector";
import { MediaDeviceSelectButton } from "./MediaDeviceSelectButton";
import type {
  QuestionDTO,
  TranscriptSegmentDTO,
  TokenResponse,
  SessionPolicy,
} from "./types";

interface Props {
  sessionId: string;
  jobTitle: string;
  questions: QuestionDTO[];
  initialTranscript: TranscriptSegmentDTO[];
  durationMinutes: number | null;
  candidateToken: string;
  userAvatarUrl?: string | null;
  userName?: string | null;
  policy?: SessionPolicy;
}

function fmt(ms: number) {
  const neg = ms < 0;
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${neg ? "-" : ""}${h > 0 ? pad(h) + ":" : ""}${pad(m)}:${pad(s)}`;
}

export function HrInterviewRoom(props: Props) {
  const [conn, setConn] = useState<TokenResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startEpochRef = useRef<number>(0);
  if (startEpochRef.current === 0) startEpochRef.current = Date.now();

  // Prevent outer window scrolling and lock layout strictly to 100% single viewport
  useEffect(() => {
    const origHtmlOverflow = document.documentElement.style.overflow;
    const origBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.style.overflow = origHtmlOverflow;
      document.body.style.overflow = origBodyOverflow;
    };
  }, []);

  useEffect(() => {
    fetch("/api/livekit/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: props.sessionId }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error ?? "Token error");
        return r.json();
      })
      .then(setConn)
      .catch((e) => setError(e.message));
  }, [props.sessionId]);

  if (error)
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)] items-center justify-center bg-slate-50 dark:bg-[#0B0F17] text-red-600 dark:text-red-400">
        Could not join room: {error}
      </div>
    );

  if (!conn)
    return (
      <div className="flex h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)] items-center justify-center bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-brand-600 dark:text-brand-400" /> Connecting to Grevya Interviewer…
      </div>
    );

  return (
    <LiveKitRoom
      serverUrl={conn.url}
      token={conn.token}
      connect
      audio
      video
      style={{
        height: "calc(100dvh - 3.5rem)",
        maxHeight: "calc(100dvh - 3.5rem)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
      className="!h-[calc(100dvh-3.5rem)] !max-h-[calc(100dvh-3.5rem)] w-full flex flex-col min-h-0 overflow-hidden bg-slate-50 dark:bg-[#0B0F17] select-none"
    >
      <RoomAudioRenderer />
      <HrPanelInner {...props} startEpoch={startEpochRef.current} />
    </LiveKitRoom>
  );
}

function HrPanelInner({
  sessionId,
  jobTitle,
  questions,
  initialTranscript,
  durationMinutes,
  candidateToken,
  userAvatarUrl,
  startEpoch,
  policy,
}: Props & { startEpoch: number }) {
  const router = useRouter();
  const { localParticipant } = useLocalParticipant();

  const room = useRoomContext();

  // Sync avatarUrl into localParticipant metadata so it broadcasts to all participants in the meeting grid
  useEffect(() => {
    if (!localParticipant || !userAvatarUrl) return;
    try {
      const existing = localParticipant.metadata ? JSON.parse(localParticipant.metadata) : {};
      if (existing.avatarUrl !== userAvatarUrl) {
        localParticipant
          .setMetadata(JSON.stringify({ ...existing, role: "HR", avatarUrl: userAvatarUrl }))
          .catch(() => {});
      }
    } catch {
      localParticipant
        .setMetadata(JSON.stringify({ role: "HR", avatarUrl: userAvatarUrl }))
        .catch(() => {});
    }
  }, [localParticipant, userAvatarUrl]);

  const participants = useParticipants();
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [showHostSettings, setShowHostSettings] = useState(false);
  const [currentPolicy, setCurrentPolicy] = useState<SessionPolicy>(
    policy || {
      requireAdmit: false,
      screenShareRequirement: "OPTIONAL",
      cameraRequirement: "MANDATORY",
      micRequirement: "MANDATORY",
      fullscreenRequirement: "MANDATORY",
    }
  );

  const [activeSidePanel, setActiveSidePanel] = useState<"questions" | "transcript" | "participants" | null>(null);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [followup, setFollowup] = useState<string | null>(null);
  const [followupLoading, setFollowupLoading] = useState(false);

  // Admission & Ejection Data Channels for Host
  const { send: sendAdmission } = useDataChannel("admission");
  const { send: sendKick } = useDataChannel("kick");

  const [admittedSet, setAdmittedSet] = useState<Set<string>>(new Set());
  const [deniedSet, setDeniedSet] = useState<Set<string>>(new Set());
  const [admittingId, setAdmittingId] = useState<string | null>(null);

  // Derive waiting candidates (CANDIDATE with admitted === false)
  const waitingCandidates = useMemo(() => {
    return participants.filter((p) => {
      if (deniedSet.has(p.identity)) return false;
      if (admittedSet.has(p.identity)) return false;
      try {
        const m = p.metadata ? JSON.parse(p.metadata) : null;
        if (m?.role === "CANDIDATE" && m?.admitted === false) return true;
        return false;
      } catch {
        return false;
      }
    });
  }, [participants, admittedSet, deniedSet]);

  // Floating Waiting Room Popup Banner with exactly 10-Second Auto-Dismiss
  const [showAdmitBanner, setShowAdmitBanner] = useState(false);
  const prevWaitingCountRef = useRef(0);
  const bannerTimerRef = useRef<NodeJS.Timeout | null>(null);

  const dismissBanner = useCallback(() => {
    setShowAdmitBanner(false);
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const currentCount = waitingCandidates.length;
    // When candidates are waiting and either count increases or newly arrives
    if (currentCount > 0 && currentCount > prevWaitingCountRef.current) {
      setShowAdmitBanner(true);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => {
        setShowAdmitBanner(false);
      }, 10000); // exactly 10 seconds and go off
    } else if (currentCount === 0) {
      setShowAdmitBanner(false);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    }
    prevWaitingCountRef.current = currentCount;

    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [waitingCandidates.length]);

  const handleAdmitCandidate = async (identity: string) => {
    setAdmittingId(identity);
    setAdmittedSet((prev) => new Set(prev).add(identity));
    dismissBanner();
    try {
      const encoder = new TextEncoder();
      await sendAdmission(
        encoder.encode(JSON.stringify({ type: "ADMIT_PARTICIPANT", identity })),
        { reliable: true }
      ).catch(() => {});

      await fetch(`/api/sessions/${sessionId}/admit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity }),
      });
    } catch (err) {
      console.warn("Could not admit candidate from banner:", err);
    } finally {
      setAdmittingId(null);
    }
  };

  const handleDenyCandidate = async (identity: string) => {
    setDeniedSet((prev) => new Set(prev).add(identity));
    dismissBanner();
    try {
      const encoder = new TextEncoder();
      await sendKick(
        encoder.encode(JSON.stringify({ type: "KICK_PARTICIPANT", targetIdentity: identity })),
        { reliable: true }
      ).catch(() => {});

      await fetch(`/api/sessions/${sessionId}/kick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity }),
      });
    } catch (err) {
      console.warn("Could not deny candidate:", err);
    }
  };

  // Multi-Candidate Proctoring Alert State (Fullscreen & Screenshare monitoring)
  interface ProctoringAlertItem {
    id: string;
    candidateName: string;
    candidateEmail?: string | null;
    type: "FULLSCREEN" | "SCREENSHARE";
    timestamp: number;
    active: boolean;
  }

  const [proctoringAlerts, setProctoringAlerts] = useState<Map<string, ProctoringAlertItem>>(new Map());

  // 1. Real-time LiveKit Data Channel Listener for instant proctoring alerts
  useDataChannel("proctoring", (msg) => {
    try {
      const decoder = new TextDecoder();
      const str = decoder.decode(msg.payload);
      const data = JSON.parse(str);
      const name = data.candidateName || "Candidate";
      const email = data.candidateEmail || null;
      const identity = data.candidateIdentity || null;
      const key = identity || email || name;

      if (data.type === "FULLSCREEN_EXIT" || data.type === "SCREENSHARE_STOPPED") {
        setProctoringAlerts((prev) => {
          const next = new Map(prev);
          next.set(key, {
            id: key,
            candidateName: name,
            candidateEmail: email,
            type: data.type.startsWith("FULLSCREEN") ? "FULLSCREEN" : "SCREENSHARE",
            timestamp: data.timestamp || Date.now(),
            active: true,
          });
          return next;
        });
      } else if (data.type === "FULLSCREEN_ENTER" || data.type === "SCREENSHARE_RESTORED") {
        setProctoringAlerts((prev) => {
          const next = new Map(prev);
          next.set(key, {
            id: key,
            candidateName: name,
            candidateEmail: email,
            type: data.type.startsWith("FULLSCREEN") ? "FULLSCREEN" : "SCREENSHARE",
            timestamp: data.timestamp || Date.now(),
            active: false,
          });
          return next;
        });

        // Auto-dismiss restored card after 6 seconds
        setTimeout(() => {
          setProctoringAlerts((prev) => {
            const next = new Map(prev);
            const item = next.get(key);
            if (item && !item.active) {
              next.delete(key);
            }
            return next;
          });
        }, 6000);
      }
    } catch (err) {
      console.error("Error handling proctoring event:", err);
    }
  });

  // 2. Periodic flag polling as fail-safe redundancy (processes ALL new flags)
  const initialFlagCountLoaded = useRef(false);
  const lastFlagCountRef = useRef(0);
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/flags`);
        if (!res.ok) return;
        const data = await res.json();
        const flags: Array<{ label?: string; timestampMs: number }> = data.flags || [];

        // On first run, record current baseline count so past flags from previous sessions do not trigger false alerts
        if (!initialFlagCountLoaded.current) {
          lastFlagCountRef.current = flags.length;
          initialFlagCountLoaded.current = true;
          return;
        }

        if (flags.length > lastFlagCountRef.current) {
          const newFlags = flags.slice(lastFlagCountRef.current);
          for (const flagItem of newFlags) {
            if (!flagItem?.label) continue;
            const isFsExit = flagItem.label.includes("exited full screen");
            const isFsEnter =
              flagItem.label.includes("returned to full screen") ||
              flagItem.label.includes("entered full screen");
            const isSsStop = flagItem.label.includes("stopped sharing screen");
            const isSsRestore =
              flagItem.label.includes("restored screen share") ||
              flagItem.label.includes("restored screen sharing");

            if (isFsExit || isFsEnter || isSsStop || isSsRestore) {
              let parsedName = "Candidate";
              let parsedEmail: string | null = null;
              const emailMatch = flagItem.label.match(/\(([^)]+@[\w.-]+)\)/);
              if (emailMatch) parsedEmail = emailMatch[1];

              const namePart = flagItem.label.split(/exited|returned|entered|stopped|restored/)[0]?.trim();
              if (namePart) {
                parsedName = namePart.replace(/\([^)]+\)/, "").trim() || "Candidate";
              }
              const key = parsedEmail || parsedName;
              const isViolationActive = isFsExit || isSsStop;

              setProctoringAlerts((prev) => {
                const next = new Map(prev);
                next.set(key, {
                  id: key,
                  candidateName: parsedName,
                  candidateEmail: parsedEmail,
                  type: isFsExit || isFsEnter ? "FULLSCREEN" : "SCREENSHARE",
                  timestamp: Date.now(),
                  active: isViolationActive,
                });
                return next;
              });

              if (!isViolationActive) {
                setTimeout(() => {
                  setProctoringAlerts((prev) => {
                    const next = new Map(prev);
                    const item = next.get(key);
                    if (item && !item.active) {
                      next.delete(key);
                    }
                    return next;
                  });
                }, 6000);
              }
            }
          }
          lastFlagCountRef.current = flags.length;
        }
      } catch {
        /* ignore */
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [sessionId]);

  // Live timer & modals
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [ending, setEnding] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagNote, setFlagNote] = useState("");
  const [showCaptions, setShowCaptions] = useState(false);

  // Screen share loading
  const [screenLoading, setScreenLoading] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const elapsed = now - startEpoch;
  const display = durationMinutes
    ? fmt(durationMinutes * 60_000 - elapsed)
    : fmt(elapsed);
  const overtime = durationMinutes ? elapsed > durationMinutes * 60_000 : false;

  // Candidate link
  const [candidateLink, setCandidateLink] = useState(`/join/${candidateToken}`);
  useEffect(() => {
    setCandidateLink(`${window.location.origin}/join/${candidateToken}`);
  }, [candidateToken]);

  async function copyLink() {
    await navigator.clipboard.writeText(candidateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSaveFlag() {
    if (flagging) return;
    setFlagging(true);
    const label = flagNote.trim() || null;
    try {
      await fetch(`/api/sessions/${sessionId}/flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timestampMs: Math.max(0, elapsed), label }),
      });
    } catch {
      /* ignore */
    } finally {
      setFlagging(false);
      setShowFlagModal(false);
      setFlagNote("");
    }
  }

  async function endAndEvaluate() {
    setEnding(true);
    try {
      await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ENDED" }),
      });
      room?.disconnect();
    } catch {
      /* ignore */
    }
    window.location.href = `/interview/${sessionId}/evaluate`;
  }

  // HR records its own mic for transcription
  useChunkedTranscription({ sessionId, startEpoch, enabled: true });

  // Silence detection on candidate
  const micTracks = useTracks([Track.Source.Microphone]);
  const candidateAudio = useMemo(() => {
    const t = micTracks.find((tr) => {
      try {
        const role = tr.participant.metadata
          ? JSON.parse(tr.participant.metadata).role
          : null;
        return role === "CANDIDATE" && !tr.participant.isLocal;
      } catch {
        return false;
      }
    });
    return t?.publication?.track?.mediaStreamTrack ?? null;
  }, [micTracks]);

  const requestFollowup = useCallback(async () => {
    setFollowupLoading(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/followup`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.followup) setFollowup(data.followup);
    } catch {
      /* ignore */
    } finally {
      setFollowupLoading(false);
    }
  }, [sessionId]);

  useSilenceDetector(candidateAudio, requestFollowup, true);

  // Media state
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

  return (
    <div
      style={{ height: "100%", maxHeight: "100%" }}
      className="flex-1 h-full max-h-full w-full flex flex-col min-h-0 overflow-hidden bg-slate-50 dark:bg-[#0B0F17] relative select-none"
    >
      {/* ================= 1. MAIN INTERVIEW CANVAS & SIDE PANEL ================= */}
      <div className="flex-1 min-h-0 max-h-full w-full flex overflow-hidden p-1.5 sm:p-2.5 gap-2 sm:gap-2.5 relative">
        {/* Left/Center: Video Canvas (Fills 100% when side panel is closed) */}
        <div className="flex-1 min-h-0 min-w-0 w-full flex flex-col items-center justify-center relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950">
          {/* Floating Mobile Clock */}
          <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-30 pointer-events-auto flex items-center gap-2">
            {/* Live Clock Pill (Mobile only, keeps bottom bar clean) */}
            <div className="flex sm:hidden items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 px-2.5 py-1 rounded-full shadow-2xs">
              <Clock className={`h-3 w-3 ${overtime ? "text-red-500" : "text-slate-500"}`} />
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  overtime ? "text-red-600" : "text-slate-700 dark:text-slate-200"
                }`}
              >
                {display}
              </span>
            </div>
          </div>

          <VideoGrid
            onOpenParticipants={() => setActiveSidePanel("participants")}
            externalPinnedId={pinnedId}
            onExternalTogglePin={(id) => setPinnedId(pinnedId === id ? null : id)}
          />

          {/* Floating Waiting Room Admission Banner for Host (Auto-dismisses in 10s) */}
          {showAdmitBanner && waitingCandidates.length > 0 && activeSidePanel !== "participants" && (
            <div className="absolute top-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-40 max-w-md w-full animate-in slide-in-from-top-3 fade-in duration-200">
              <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900/95 dark:bg-slate-900/95 border border-amber-500/40 text-white shadow-2xl backdrop-blur-md">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate text-white">
                      {waitingCandidates.length === 1
                        ? `${waitingCandidates[0].name || "Candidate"} is in waiting room`
                        : `${waitingCandidates.length} candidates in waiting room`}
                    </p>
                    <p className="text-[10px] text-amber-300/90 truncate">Host approval required to join</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {waitingCandidates.length === 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAdmitCandidate(waitingCandidates[0].identity)}
                        disabled={admittingId === waitingCandidates[0].identity}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                      >
                        {admittingId === waitingCandidates[0].identity ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Admit"
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDenyCandidate(waitingCandidates[0].identity)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-red-950/80 hover:text-red-300 text-slate-300 text-xs font-bold transition-all border border-slate-700/80 cursor-pointer"
                      >
                        Deny
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        dismissBanner();
                        setActiveSidePanel("participants");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    >
                      Review ({waitingCandidates.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={dismissBanner}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-0.5 cursor-pointer"
                    title="Dismiss notification"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Proctoring Alerts Stack for HR (Supports multiple simultaneous candidates) */}
          {proctoringAlerts.size > 0 && (
            <div className="absolute top-4 right-4 z-40 max-w-sm w-full flex flex-col gap-2.5 pointer-events-none">
              {Array.from(proctoringAlerts.values()).map((alert) => (
                <div
                  key={alert.id}
                  className="w-full pointer-events-auto animate-in slide-in-from-top-3 fade-in duration-200"
                >
                  <div
                    className={`p-3.5 sm:p-4 rounded-2xl shadow-xl border backdrop-blur-md flex items-start gap-3 transition-all ${
                      alert.active
                        ? "bg-amber-500/95 text-white border-amber-400/80 shadow-amber-500/20"
                        : "bg-emerald-600/95 text-white border-emerald-500/80 shadow-emerald-500/20"
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${
                        alert.active
                          ? "bg-white/20 text-white animate-bounce"
                          : "bg-white/20 text-white"
                      }`}
                    >
                      {alert.active ? (
                        <ShieldAlert className="h-4 w-4 sm:h-5 sm:w-5" />
                      ) : (
                        <Check className="h-4 w-4 sm:h-5 sm:w-5" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">
                          {alert.active
                            ? alert.type === "FULLSCREEN"
                              ? "Fullscreen Exited"
                              : "Screen Share Stopped"
                            : alert.type === "FULLSCREEN"
                            ? "Fullscreen Restored"
                            : "Screen Share Restored"}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setProctoringAlerts((prev) => {
                              const next = new Map(prev);
                              next.delete(alert.id);
                              return next;
                            });
                          }}
                          className="text-white/80 hover:text-white p-0.5 cursor-pointer ml-2"
                          title="Dismiss alert"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-xs leading-snug font-medium text-white/95">
                        {alert.active ? (
                          alert.type === "FULLSCREEN" ? (
                            <>
                              <span className="font-bold">{alert.candidateName}</span>
                              {alert.candidateEmail && (
                                <span className="opacity-90 font-normal"> ({alert.candidateEmail})</span>
                              )}{" "}
                              exited full screen mode or switched windows. The candidate&apos;s view is currently paused.
                            </>
                          ) : (
                            <>
                              <span className="font-bold">{alert.candidateName}</span>
                              {alert.candidateEmail && (
                                <span className="opacity-90 font-normal"> ({alert.candidateEmail})</span>
                              )}{" "}
                              stopped sharing their desktop screen.
                            </>
                          )
                        ) : (
                          <>
                            <span className="font-bold">{alert.candidateName}</span>
                            {alert.candidateEmail && (
                              <span className="opacity-90 font-normal"> ({alert.candidateEmail})</span>
                            )}{" "}
                            has re-entered and restored{" "}
                            {alert.type === "FULLSCREEN" ? "full screen mode" : "screen sharing"}.
                          </>
                        )}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-white/90 font-semibold">
                        <Flag className="h-3 w-3" />
                        <span>
                          {alert.active
                            ? "Violation timestamp automatically recorded in evaluation flags"
                            : "Restoration recorded in audit timeline"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Floating Netflix-Style Subtitles (CC) Overlay */}
          {showCaptions && (
            <div className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 w-full max-w-2xl px-4 pointer-events-none flex justify-center">
              <TranscriptFeed
                sessionId={sessionId}
                initial={initialTranscript}
                jobTitle={jobTitle}
                onClose={() => setShowCaptions(false)}
              />
            </div>
          )}

          {/* Floating Side Drawer OVERLAY (Questions, Live Transcript, People) */}
          {activeSidePanel && (
            <>
              {/* Mobile Backdrop Overlay */}
              <div
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
                onClick={() => setActiveSidePanel(null)}
              />

              <aside className="fixed inset-x-0 bottom-0 max-h-[85vh] z-40 w-full md:absolute md:inset-x-auto md:right-3 md:top-3 md:bottom-3 md:max-h-none md:w-[420px] lg:w-[440px] bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xl flex flex-col min-h-0 overflow-hidden animate-in slide-in-from-bottom md:slide-in-from-right duration-200">
                {/* Mobile Drag Indicator Bar */}
                <div className="w-12 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 mb-1 sm:hidden shrink-0" />

                {/* Drawer Header (Two-row responsive layout for 100% pixel-perfect fit on mobile & desktop) */}
                <div className="flex flex-col border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-3 py-2.5 sm:px-4 sm:py-3 shrink-0 gap-2.5">
                  {/* Row 1: Section Title + Header Actions */}
                  <div className="flex items-center justify-between min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#02A4EF]/15 text-[#02A4EF] shrink-0">
                        {activeSidePanel === "questions" && <HelpCircle className="h-4 w-4" />}
                        {activeSidePanel === "transcript" && <FileText className="h-4 w-4" />}
                        {activeSidePanel === "participants" && <Users className="h-4 w-4" />}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {activeSidePanel === "questions"
                          ? "Questions"
                          : activeSidePanel === "transcript"
                          ? "Live Transcript"
                          : "People"}
                      </h3>
                      {activeSidePanel === "questions" && (
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                          {questions.length}
                        </span>
                      )}
                      {activeSidePanel === "participants" && (
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                          {participants.length}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowHostSettings(true)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        title="HR & Security Controls"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Settings</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSidePanel(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Close drawer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Full-width 3-column Segmented Pill Tabs (100% width, never overflows) */}
                  <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 gap-1 w-full">
                    {/* Questions Tab */}
                    <button
                      type="button"
                      onClick={() => setActiveSidePanel("questions")}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs transition-all cursor-pointer select-none min-w-0 ${
                        activeSidePanel === "questions"
                          ? "bg-white dark:bg-slate-900 text-[#02A4EF] shadow-xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
                      }`}
                    >
                      <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Questions</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums shrink-0 ${
                          activeSidePanel === "questions"
                            ? "bg-[#02A4EF]/15 text-[#02A4EF]"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {questions.length}
                      </span>
                    </button>

                    {/* Transcript Tab */}
                    <button
                      type="button"
                      onClick={() => setActiveSidePanel("transcript")}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs transition-all cursor-pointer select-none min-w-0 ${
                        activeSidePanel === "transcript"
                          ? "bg-white dark:bg-slate-900 text-[#02A4EF] shadow-xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Transcript</span>
                    </button>

                    {/* People Tab */}
                    <button
                      type="button"
                      onClick={() => setActiveSidePanel("participants")}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs transition-all cursor-pointer select-none min-w-0 ${
                        activeSidePanel === "participants"
                          ? "bg-white dark:bg-slate-900 text-[#02A4EF] shadow-xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">People</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums shrink-0 ${
                          activeSidePanel === "participants"
                            ? "bg-[#02A4EF]/15 text-[#02A4EF]"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {participants.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto min-h-0 max-h-full flex flex-col">
                  {activeSidePanel === "questions" ? (
                    <QuestionSidebar
                      initial={questions}
                      followup={followup}
                      followupLoading={followupLoading}
                      onDismissFollowup={() => setFollowup(null)}
                    />
                  ) : activeSidePanel === "transcript" ? (
                    <LiveTranscriptSidebar
                      sessionId={sessionId}
                      initial={initialTranscript}
                      jobTitle={jobTitle}
                    />
                  ) : (
                    <ParticipantsDrawer
                      sessionId={sessionId}
                      isHost={true}
                      hideHeader={true}
                      pinnedId={pinnedId}
                      onTogglePin={(id) => setPinnedId(pinnedId === id ? null : id)}
                      onBringToGrid={(id) => setPinnedId(id)}
                      onClose={() => setActiveSidePanel(null)}
                      onOpenSettings={() => setShowHostSettings(true)}
                    />
                  )}
                </div>
              </aside>
            </>
          )}
        </div>
      </div>

      {/* ================= 2. THE BOTTOM CONTROL BAR ================= */}
      <footer className="h-14 shrink-0 w-full bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 sm:px-4 md:px-6 flex items-center justify-between z-30 shadow-xs gap-1 sm:gap-2 md:gap-3">
        {/* Left Side: Meeting details & Live Timer */}
        <div className="hidden sm:flex items-center gap-1.5 sm:gap-3 min-w-0">
          <span className="hidden lg:inline-block text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[160px] truncate bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md">
            {jobTitle}
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 px-2 py-1 sm:px-2.5 rounded-md shadow-2xs">
            <Clock className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${overtime ? "text-red-500" : "text-slate-500 dark:text-slate-400"}`} />
            <span
              className={`font-mono text-[11px] sm:text-xs font-bold tabular-nums ${
                overtime ? "text-red-600 dark:text-red-400" : "text-slate-700 dark:text-slate-200"
              }`}
            >
              {display}
            </span>
          </div>

          <button
            onClick={copyLink}
            className="hidden sm:flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md transition-colors"
            title="Copy candidate invite link"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied!" : "Invite link"}</span>
          </button>
        </div>

        {/* Center: Action Buttons */}
        <div className="flex items-center justify-center gap-2 sm:gap-3 mx-auto sm:mx-0">
          {/* Microphone with Device Selector Arrow */}
          <MediaDeviceSelectButton
            kind="audioinput"
            enabled={micOn}
            onToggle={() => localParticipant?.setMicrophoneEnabled(!micOn)}
          />

          {/* Camera with Device Selector Arrow */}
          <MediaDeviceSelectButton
            kind="videoinput"
            enabled={camOn}
            onToggle={() => localParticipant?.setCameraEnabled(!camOn)}
          />

          {/* Mobile Questions Quick Button */}
          <button
            type="button"
            onClick={() => setActiveSidePanel(activeSidePanel === "questions" ? null : "questions")}
            className={`flex sm:hidden h-10 w-10 items-center justify-center rounded-full transition-all duration-200 shadow-sm relative shrink-0 ${
              activeSidePanel === "questions"
                ? "bg-brand-600 text-white shadow-brand-500/30"
                : "bg-brand-50 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800"
            }`}
            title="Interview questions"
          >
            <HelpCircle className="h-4.5 w-4.5" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-700 text-[10px] font-bold text-white ring-1 ring-white">
              {questions.length}
            </span>
          </button>

          {/* Captions CC Toggle (Desktop) */}
          <button
            onClick={() => setShowCaptions(!showCaptions)}
            className={`hidden sm:flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full transition-all duration-200 shadow-sm ${
              showCaptions
                ? "bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-300 dark:border-blue-700 ring-2 ring-blue-500/20"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700"
            }`}
            title={showCaptions ? "Turn off live captions" : "Turn on live captions"}
          >
            <Subtitles className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </button>

          {/* Screen Share (Desktop) */}
          <button
            onClick={toggleScreenShare}
            disabled={screenLoading}
            className={`hidden sm:flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full transition-all duration-200 shadow-sm ${
              screenOn
                ? "bg-blue-600 text-white hover:bg-blue-700 ring-2 ring-blue-400"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700"
            }`}
            title={screenOn ? "Stop presenting screen" : "Present now (Screen Share)"}
          >
            {screenOn ? <ScreenShareOff className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <ScreenShare className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
          </button>

          {/* Flag Moment (Desktop) */}
          <button
            onClick={() => setShowFlagModal(true)}
            className="hidden sm:flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-600 dark:hover:text-amber-400 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 shadow-sm transition-all duration-200"
            title="Flag important moment for evaluation"
          >
            <Flag className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500" />
          </button>

          {/* Mobile "More" Menu Button (3 dots) */}
          <button
            type="button"
            onClick={() => setShowMobileMore(true)}
            className="flex sm:hidden h-10 w-10 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 shadow-sm transition-colors shrink-0"
            title="More options"
          >
            <MoreVertical className="h-4.5 w-4.5" />
          </button>

          {/* End Call / Leave */}
          <button
            onClick={() => setShowConfirmModal(true)}
            className="flex items-center justify-center gap-1.5 h-10 w-10 sm:h-12 sm:w-auto sm:px-5 rounded-full bg-red-600 hover:bg-red-700 text-white font-semibold text-xs transition-all shadow-md active:scale-95 shrink-0"
            title="End Interview & Evaluate"
          >
            <PhoneOff className="h-4 w-4" />
            <span className="hidden sm:inline">End & evaluate</span>
          </button>
        </div>

        {/* Right Side: Drawer Controls (Desktop only) */}
        <div className="hidden sm:flex items-center gap-1 sm:gap-2">
          {/* Questions & AI followups */}
          <button
            type="button"
            onClick={() =>
              setActiveSidePanel(activeSidePanel === "questions" ? null : "questions")
            }
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
              activeSidePanel === "questions"
                ? "bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-300 dark:border-brand-700 ring-2 ring-brand-500/20 shadow-sm"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
            }`}
            title="Interview questions"
          >
            <HelpCircle className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span className="hidden lg:inline">Questions</span>
            <span className="rounded-full bg-brand-600 text-white px-1.5 py-0.2 text-[10px] font-bold">
              {questions.length}
            </span>
          </button>

          {/* Full Live Transcript */}
          <button
            type="button"
            onClick={() =>
              setActiveSidePanel(activeSidePanel === "transcript" ? null : "transcript")
            }
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
              activeSidePanel === "transcript"
                ? "bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-300 dark:border-brand-700 ring-2 ring-brand-500/20 shadow-sm"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
            }`}
            title="Live transcript"
          >
            <FileText className="h-4 w-4 text-slate-600 dark:text-slate-300" />
            <span className="hidden lg:inline">Transcript</span>
          </button>

          {/* People / Candidates in Call */}
          <button
            type="button"
            onClick={() =>
              setActiveSidePanel(activeSidePanel === "participants" ? null : "participants")
            }
            className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs ${
              activeSidePanel === "participants"
                ? "bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-300 dark:border-brand-700 ring-2 ring-brand-500/20 shadow-sm"
                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
            }`}
            title="People in meeting"
          >
            <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span className="hidden lg:inline">People</span>
            <span className="rounded-full bg-slate-700 text-white px-1.5 py-0.2 text-[10px] font-bold">
              {participants.length}
            </span>
            {waitingCandidates.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-amber-500 text-white text-[9px] font-bold shadow-sm animate-pulse">
                {waitingCandidates.length}
              </span>
            )}
          </button>

          {/* Host & Access Controls */}
          <button
            type="button"
            onClick={() => setShowHostSettings(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-2xs transition-all"
            title="Host & security controls"
          >
            <Shield className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <span className="hidden lg:inline">Host Controls</span>
          </button>
        </div>
      </footer>

      {/* Mobile More Options Bottom Sheet */}
      {showMobileMore && (
        <div
          className="fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:hidden animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMobileMore(false);
          }}
        >
          <div className="w-full bg-white dark:bg-slate-900 rounded-t-3xl p-5 shadow-2xl border-t border-slate-200 dark:border-slate-800 animate-in slide-in-from-bottom duration-200">
            <div className="w-12 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Meeting Options</h3>
              <button
                type="button"
                onClick={() => setShowMobileMore(false)}
                className="p-1 rounded-lg text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {/* People */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false);
                  setActiveSidePanel("participants");
                }}
                className="relative flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Users className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>People ({participants.length})</span>
                {waitingCandidates.length > 0 && (
                  <span className="ml-auto rounded-full bg-amber-500 text-white px-1.5 py-0.2 text-[9px] font-bold">
                    {waitingCandidates.length} waiting
                  </span>
                )}
              </button>

              {/* Host Controls */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false);
                  setShowHostSettings(true);
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Shield className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>Host Controls</span>
              </button>

              {/* Flag Moment */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false);
                  setShowFlagModal(true);
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-amber-200/90 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-left text-xs font-semibold hover:bg-amber-100/70 dark:hover:bg-amber-900/50"
              >
                <Flag className="h-4 w-4 text-amber-500 shrink-0" />
                <span>Flag Moment</span>
              </button>

              {/* Transcript */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false);
                  setActiveSidePanel("transcript");
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <FileText className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>Live Transcript</span>
              </button>

              {/* Captions CC */}
              <button
                type="button"
                onClick={() => {
                  setShowCaptions(!showCaptions);
                  setShowMobileMore(false);
                }}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left text-xs font-semibold ${
                  showCaptions
                    ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                <Subtitles className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>{showCaptions ? "Captions On" : "Turn On Captions"}</span>
              </button>

              {/* Screen Share */}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false);
                  toggleScreenShare();
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <ScreenShare className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{screenOn ? "Stop Share" : "Share Screen"}</span>
              </button>

              {/* Copy Invite Link */}
              <button
                type="button"
                onClick={() => {
                  copyLink();
                  setShowMobileMore(false);
                }}
                className="col-span-2 flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Copy className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span>{copied ? "Link Copied!" : "Copy Invite Link"}</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate max-w-[200px] font-medium">{jobTitle}</span>
              <span className="font-mono">{display}</span>
            </div>
          </div>
        </div>
      )}

      {/* Host Settings Modal */}
      <HostSettingsModal
        sessionId={sessionId}
        initialPolicy={currentPolicy}
        isOpen={showHostSettings}
        onClose={() => setShowHostSettings(false)}
        onSaved={(p) => setCurrentPolicy(p)}
      />

      {/* Flag Modal */}
      {showFlagModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget && !flagging) {
              setShowFlagModal(false);
            }
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <Flag className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Flag Moment at {fmt(elapsed)}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Bookmark this timestamp to review during candidate scoring.
                </p>
                <input
                  type="text"
                  placeholder="Optional note (e.g., 'Strong answer on caching', 'Hedging on testing')"
                  value={flagNote}
                  onChange={(e) => setFlagNote(e.target.value)}
                  className="input mt-3 text-xs"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveFlag();
                  }}
                />
                <div className="mt-4 flex items-center justify-end gap-2">
                  <button
                    onClick={() => setShowFlagModal(false)}
                    className="btn-ghost text-xs"
                    disabled={flagging}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveFlag}
                    className="btn-primary text-xs"
                    disabled={flagging}
                  >
                    {flagging ? "Saving…" : "Save Flag"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget && !ending) {
              setShowConfirmModal(false);
            }
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-xl border border-slate-100 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                <PhoneOff className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  End Interview & Evaluate?
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Are you sure you want to end this interview session?
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  The call will end, and you will proceed to the evaluation page to review transcripts, notes, and AI analysis.
                </p>
                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    onClick={() => setShowConfirmModal(false)}
                    className="btn-ghost text-xs font-semibold"
                    disabled={ending}
                  >
                    Stay in meeting
                  </button>
                  <button
                    onClick={endAndEvaluate}
                    className="btn bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-4 py-2"
                    disabled={ending}
                  >
                    {ending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Evaluating…
                      </>
                    ) : (
                      "Yes, End & Evaluate"
                    )}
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
