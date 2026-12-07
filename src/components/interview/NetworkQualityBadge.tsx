"use client";

import { useEffect, useState } from "react";
import { useLocalParticipant, useRemoteParticipants } from "@livekit/components-react";
import { ConnectionQuality, ParticipantEvent, Participant } from "livekit-client";
import { Wifi, Activity } from "lucide-react";

function getQualityMeta(quality: ConnectionQuality | undefined) {
  switch (quality) {
    case ConnectionQuality.Excellent:
      return {
        label: "Excellent",
        badgeColor: "bg-slate-900/85 border-emerald-500/40 text-emerald-400",
        dotColor: "bg-emerald-400",
        bars: 3,
      };
    case ConnectionQuality.Good:
      return {
        label: "Good",
        badgeColor: "bg-slate-900/85 border-emerald-500/40 text-emerald-400",
        dotColor: "bg-emerald-400",
        bars: 2,
      };
    case ConnectionQuality.Poor:
      return {
        label: "Unstable",
        badgeColor: "bg-slate-900/85 border-amber-500/40 text-amber-400",
        dotColor: "bg-amber-400 animate-pulse",
        bars: 1,
      };
    case ConnectionQuality.Lost:
      return {
        label: "Disconnected",
        badgeColor: "bg-slate-900/85 border-red-500/40 text-red-400",
        dotColor: "bg-red-400",
        bars: 0,
      };
    case ConnectionQuality.Unknown:
    default:
      return {
        label: "Checking",
        badgeColor: "bg-slate-900/85 border-white/10 text-slate-300",
        dotColor: "bg-slate-400",
        bars: 1,
      };
  }
}

function SignalBars({ count }: { count: number }) {
  return (
    <div className="flex items-end gap-0.5 h-3">
      <span className={`w-0.5 rounded-xs transition-colors ${count >= 1 ? "h-1.5 bg-current" : "h-1.5 opacity-25 bg-current"}`} />
      <span className={`w-0.5 rounded-xs transition-colors ${count >= 2 ? "h-2.5 bg-current" : "h-2.5 opacity-25 bg-current"}`} />
      <span className={`w-0.5 rounded-xs transition-colors ${count >= 3 ? "h-3.5 bg-current" : "h-3.5 opacity-25 bg-current"}`} />
    </div>
  );
}

export function NetworkQualityBadge() {
  const { localParticipant } = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const candidate = remoteParticipants[0];

  const [localQuality, setLocalQuality] = useState<ConnectionQuality>(
    localParticipant?.connectionQuality ?? ConnectionQuality.Unknown
  );
  const [candidateQuality, setCandidateQuality] = useState<ConnectionQuality>(
    candidate?.connectionQuality ?? ConnectionQuality.Unknown
  );

  // Subscribe to local participant connection quality changes
  useEffect(() => {
    if (!localParticipant) return;
    setLocalQuality(localParticipant.connectionQuality);

    const onQualityChanged = (quality: ConnectionQuality) => {
      setLocalQuality(quality);
    };

    localParticipant.on(ParticipantEvent.ConnectionQualityChanged, onQualityChanged);
    return () => {
      localParticipant.off(ParticipantEvent.ConnectionQualityChanged, onQualityChanged);
    };
  }, [localParticipant]);

  // Subscribe to candidate connection quality changes
  useEffect(() => {
    if (!candidate) {
      setCandidateQuality(ConnectionQuality.Unknown);
      return;
    }
    setCandidateQuality(candidate.connectionQuality);

    const onQualityChanged = (quality: ConnectionQuality) => {
      setCandidateQuality(quality);
    };

    candidate.on(ParticipantEvent.ConnectionQualityChanged, onQualityChanged);
    return () => {
      candidate.off(ParticipantEvent.ConnectionQualityChanged, onQualityChanged);
    };
  }, [candidate]);

  const hrMeta = getQualityMeta(localQuality);
  const candidateMeta = getQualityMeta(candidate ? candidateQuality : ConnectionQuality.Unknown);

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 select-none">
      {/* HR Network Pill */}
      <div
        className={`flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border text-[10px] sm:text-xs font-semibold shadow-2xs transition-all backdrop-blur-md ${hrMeta.badgeColor}`}
        title={`Your Network Quality: ${hrMeta.label}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${hrMeta.dotColor}`} />
        <SignalBars count={hrMeta.bars} />
        <span className="text-[10px] sm:text-[11px]">
          <span className="hidden sm:inline font-bold">You (HR): </span>
          <span className="sm:hidden font-bold">You: </span>
          {hrMeta.label}
        </span>
      </div>

      {/* Candidate Network Pill */}
      {candidate ? (
        <div
          className={`flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border text-[10px] sm:text-xs font-semibold shadow-2xs transition-all backdrop-blur-md ${candidateMeta.badgeColor}`}
          title={`Candidate Network Quality: ${candidateMeta.label}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${candidateMeta.dotColor}`} />
          <SignalBars count={candidateMeta.bars} />
          <span className="text-[10px] sm:text-[11px]">
            <span className="hidden sm:inline font-bold">Candidate: </span>
            <span className="sm:hidden font-bold">Cand: </span>
            {candidateMeta.label}
          </span>
        </div>
      ) : (
        <div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold shadow-2xs transition-all backdrop-blur-md bg-slate-900/85 border-white/10 text-slate-300"
          title="Waiting for candidate to join"
        >
          <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-amber-400 animate-pulse" />
          <Activity className="h-3 w-3 text-amber-400" />
          <span className="text-[11px]">
            <span className="font-bold text-slate-200">Candidate: </span>
            Waiting…
          </span>
        </div>
      )}
    </div>
  );
}
