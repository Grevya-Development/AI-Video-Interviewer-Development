"use client";

import { useState } from "react";
import {
  useParticipants,
  useLocalParticipant,
  useDataChannel,
} from "@livekit/components-react";
import { Participant } from "livekit-client";
import {
  X,
  Users,
  UserX,
  Pin,
  PinOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Shield,
  UserCheck,
  Check,
  AlertTriangle,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";

interface ParticipantsDrawerProps {
  sessionId: string;
  isHost: boolean;
  pinnedId: string | null;
  onTogglePin: (identity: string) => void;
  onBringToGrid?: (identity: string) => void;
  onClose: () => void;
  onOpenSettings?: () => void;
  hideHeader?: boolean;
}

function roleOf(metadata?: string): "HR" | "CANDIDATE" | "UNKNOWN" {
  try {
    const m = metadata ? JSON.parse(metadata) : null;
    return m?.role ?? "UNKNOWN";
  } catch {
    return "UNKNOWN";
  }
}

function emailOf(metadata?: string): string | null {
  try {
    const m = metadata ? JSON.parse(metadata) : null;
    return m?.email ?? null;
  } catch {
    return null;
  }
}

function isAdmittedOf(metadata?: string): boolean {
  try {
    const m = metadata ? JSON.parse(metadata) : null;
    if (m?.admitted !== undefined) return Boolean(m.admitted);
    return true;
  } catch {
    return true;
  }
}

function getInitials(name?: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ParticipantsDrawer({
  sessionId,
  isHost,
  pinnedId,
  onTogglePin,
  onBringToGrid,
  onClose,
  onOpenSettings,
  hideHeader = true,
}: ParticipantsDrawerProps) {
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const { send } = useDataChannel("admission");
  const { send: sendKick } = useDataChannel("kick");

  const [kickingIdentity, setKickingIdentity] = useState<string | null>(null);
  const [admittingIdentity, setAdmittingIdentity] = useState<string | null>(null);
  const [confirmKick, setConfirmKick] = useState<{ identity: string; name: string } | null>(null);

  // Optimistic tracking for instant UI dismissal and updates
  const [optimisticAdmitted, setOptimisticAdmitted] = useState<Set<string>>(new Set());
  const [optimisticDenied, setOptimisticDenied] = useState<Set<string>>(new Set());

  // Group participants into admitted vs waiting
  const waitingParticipants: Participant[] = [];
  const activeParticipants: Participant[] = [];

  for (const p of participants) {
    if (optimisticDenied.has(p.identity)) continue;
    const isAdmitted = optimisticAdmitted.has(p.identity) || isAdmittedOf(p.metadata);
    if (roleOf(p.metadata) === "CANDIDATE" && !isAdmitted) {
      waitingParticipants.push(p);
    } else {
      activeParticipants.push(p);
    }
  }

  // Admit participant
  async function handleAdmit(identity: string) {
    setAdmittingIdentity(identity);
    setOptimisticAdmitted((prev) => new Set(prev).add(identity));

    try {
      // 1. Broadcast admission over data channel immediately
      const encoder = new TextEncoder();
      await send(encoder.encode(JSON.stringify({ type: "ADMIT_PARTICIPANT", identity })), {
        reliable: true,
      }).catch(() => {});

      // 2. Persist to DB and sync with LiveKit server
      await fetch(`/api/sessions/${sessionId}/admit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity }),
      });
    } catch (err) {
      console.warn("Could not admit participant:", err);
    } finally {
      setAdmittingIdentity(null);
    }
  }

  // Admit all waiting
  async function handleAdmitAll() {
    setAdmittingIdentity("ALL");
    setOptimisticAdmitted((prev) => {
      const next = new Set(prev);
      waitingParticipants.forEach((p) => next.add(p.identity));
      return next;
    });

    try {
      // 1. Broadcast admission over data channel immediately
      const encoder = new TextEncoder();
      await send(encoder.encode(JSON.stringify({ type: "ADMIT_ALL" })), {
        reliable: true,
      }).catch(() => {});

      // 2. Persist to DB and sync with LiveKit server
      await fetch(`/api/sessions/${sessionId}/admit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admitAll: true }),
      });
    } catch (err) {
      console.warn("Could not admit all participants:", err);
    } finally {
      setAdmittingIdentity(null);
    }
  }

  // Kick participant
  async function handleKick(identity: string) {
    setKickingIdentity(identity);
    setOptimisticDenied((prev) => new Set(prev).add(identity));

    try {
      // 1. Send data channel notification first so client shows friendly ejection UI
      const encoder = new TextEncoder();
      await sendKick(
        encoder.encode(JSON.stringify({ type: "KICK_PARTICIPANT", targetIdentity: identity })),
        { reliable: true }
      ).catch(() => {});

      // 2. Call server to remove participant connection from LiveKit room
      await fetch(`/api/sessions/${sessionId}/kick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity }),
      });
    } catch (err) {
      console.warn("Could not kick participant:", err);
    } finally {
      setKickingIdentity(null);
      setConfirmKick(null);
    }
  }

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-slate-900 select-none overflow-hidden text-slate-800 dark:text-slate-100">
      {/* Header (only shown if not nested inside tab drawer) */}
      {!hideHeader && (
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3 shrink-0 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <h3 className="text-sm font-bold">People</h3>
            <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              {participants.length}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {isHost && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Meeting & Host Settings"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Waiting Room Section (Knocking candidates) */}
        {waitingParticipants.length > 0 && isHost && (
          <div className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Waiting to Join ({waitingParticipants.length})</span>
              </div>
              {waitingParticipants.length > 1 && (
                <button
                  type="button"
                  onClick={handleAdmitAll}
                  disabled={admittingIdentity === "ALL"}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 shadow-sm transition-all"
                >
                  {admittingIdentity === "ALL" ? "Admitting..." : "Admit All"}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {waitingParticipants.map((p) => {
                const name = p.name || p.identity;
                const email = emailOf(p.metadata);
                return (
                  <div
                    key={p.identity}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 shadow-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 font-bold flex items-center justify-center text-xs shrink-0">
                        {getInitials(name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate text-slate-900 dark:text-white">{name}</p>
                        {email && <p className="text-[10px] text-slate-500 truncate">{email}</p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAdmit(p.identity)}
                        disabled={admittingIdentity === p.identity}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-1 transition-all"
                        title="Admit into meeting"
                      >
                        {admittingIdentity === p.identity ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Admit"
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKick(p.identity)}
                        disabled={kickingIdentity === p.identity}
                        className="rounded-lg bg-red-100 hover:bg-red-200 text-red-700 dark:bg-red-950/60 dark:text-red-300 text-xs font-bold px-2 py-1 transition-all"
                        title="Deny request"
                      >
                        Deny
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Participants List */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
            In Call ({activeParticipants.length})
          </p>

          {activeParticipants.map((p) => {
            const isLocal = p.isLocal;
            const role = roleOf(p.metadata);
            const email = emailOf(p.metadata);
            const name = p.name || p.identity;
            const isPinned = pinnedId === `camera-${p.identity}`;
            const micEnabled = p.isMicrophoneEnabled;
            const camEnabled = p.isCameraEnabled;

            return (
              <div
                key={p.identity}
                className="group flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-all"
              >
                {/* Avatar and Info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      role === "HR"
                        ? "bg-brand-600 text-white"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {getInitials(name)}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate text-slate-900 dark:text-white">
                        {name} {isLocal && "(You)"}
                      </span>
                      {role === "HR" && (
                        <span className="rounded-full bg-brand-100 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300 text-[10px] font-bold px-1.5 py-0.2">
                          HR
                        </span>
                      )}
                    </div>
                    {email && (
                      <p className="text-[10px] text-slate-400 truncate">{email}</p>
                    )}
                  </div>
                </div>

                {/* Status Badges & Host Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Mic status indicator */}
                  <div
                    className={`p-1 rounded-md ${
                      micEnabled
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                    title={micEnabled ? "Microphone active" : "Microphone muted"}
                  >
                    {micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  </div>

                  {/* Camera status indicator */}
                  <div
                    className={`p-1 rounded-md ${
                      camEnabled
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                    title={camEnabled ? "Camera active" : "Camera turned off"}
                  >
                    {camEnabled ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  </div>

                  {/* Pin / Spotlight action */}
                  <button
                    type="button"
                    onClick={() => onTogglePin(`camera-${p.identity}`)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      isPinned
                        ? "bg-brand-100 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300"
                        : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                    title={isPinned ? "Unpin from main screen" : "Pin to main screen"}
                  >
                    {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </button>

                  {/* Bring into visible grid if requested */}
                  {onBringToGrid && (
                    <button
                      type="button"
                      onClick={() => onBringToGrid(p.identity)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Move to visible front grid"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {/* Kick Candidate (HR only, not for self) */}
                  {isHost && !isLocal && (
                    <button
                      type="button"
                      onClick={() => setConfirmKick({ identity: p.identity, name })}
                      disabled={kickingIdentity === p.identity}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                      title="Kick / Remove candidate"
                    >
                      <UserX className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kick Confirmation Dialog */}
      {confirmKick && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2.5 text-red-600">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h4 className="text-sm font-bold">Remove Candidate?</h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to remove <span className="font-bold text-slate-900 dark:text-white">{confirmKick.name}</span> from this session? They will be immediately disconnected.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmKick(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleKick(confirmKick.identity)}
                disabled={Boolean(kickingIdentity)}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm flex items-center gap-1.5"
              >
                {kickingIdentity ? <Loader2 className="h-3 w-3 animate-spin" /> : "Remove Candidate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
