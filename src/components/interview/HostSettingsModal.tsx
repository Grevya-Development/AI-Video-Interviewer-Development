"use client";

import { useState, useEffect } from "react";
import { useDataChannel } from "@livekit/components-react";
import {
  X,
  Shield,
  Users,
  Lock,
  Mail,
  Monitor,
  Camera,
  Mic,
  Maximize,
  Save,
  Check,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { SessionPolicy, RequirementLevel } from "./types";

interface HostSettingsModalProps {
  sessionId: string;
  initialPolicy: SessionPolicy;
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (newPolicy: SessionPolicy) => void;
}

const REQUIREMENT_OPTIONS: { value: RequirementLevel; label: string; desc: string }[] = [
  { value: "MANDATORY", label: "Mandatory", desc: "Required before joining" },
  { value: "OPTIONAL", label: "Optional", desc: "Candidate can choose or skip" },
  { value: "NOT_ALLOWED", label: "Not Allowed", desc: "Candidate cannot use this" },
];

export function HostSettingsModal({
  sessionId,
  initialPolicy,
  isOpen,
  onClose,
  onSaved,
}: HostSettingsModalProps) {
  const { send } = useDataChannel("policy");

  const [policy, setPolicy] = useState<SessionPolicy>({
    maxCandidates: initialPolicy.maxCandidates ?? null,
    requireAdmit: initialPolicy.requireAdmit ?? false,
    allowedEmails: initialPolicy.allowedEmails ?? "",
    screenShareRequirement: initialPolicy.screenShareRequirement ?? "OPTIONAL",
    cameraRequirement: initialPolicy.cameraRequirement ?? "MANDATORY",
    micRequirement: initialPolicy.micRequirement ?? "MANDATORY",
    fullscreenRequirement: initialPolicy.fullscreenRequirement ?? "MANDATORY",
  });

  useEffect(() => {
    if (isOpen) {
      setPolicy({
        maxCandidates: initialPolicy.maxCandidates ?? null,
        requireAdmit: initialPolicy.requireAdmit ?? false,
        allowedEmails: initialPolicy.allowedEmails ?? "",
        screenShareRequirement: initialPolicy.screenShareRequirement ?? "OPTIONAL",
        cameraRequirement: initialPolicy.cameraRequirement ?? "MANDATORY",
        micRequirement: initialPolicy.micRequirement ?? "MANDATORY",
        fullscreenRequirement: initialPolicy.fullscreenRequirement ?? "MANDATORY",
      });
      setError(null);
    }
  }, [isOpen, initialPolicy]);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const rawNum = policy.maxCandidates ? Number(policy.maxCandidates) : null;
      const cleanMax = rawNum && rawNum > 0 ? rawNum : null;

      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxCandidates: cleanMax,
          requireAdmit: Boolean(policy.requireAdmit),
          allowedEmails: policy.allowedEmails ? policy.allowedEmails.trim() : null,
          screenShareRequirement: policy.screenShareRequirement,
          cameraRequirement: policy.cameraRequirement,
          micRequirement: policy.micRequirement,
          fullscreenRequirement: policy.fullscreenRequirement,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error ?? "Failed to save host settings");
      }

      // Broadcast updated policy to participants via LiveKit data channel
      const encoder = new TextEncoder();
      await send(
        encoder.encode(JSON.stringify({ type: "POLICY_UPDATE", policy })),
        { reliable: true }
      ).catch(() => {});

      setSaveSuccess(true);
      onSaved?.(policy);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 800);
    } catch (err: any) {
      setError(err?.message || "Could not save host controls");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50/80 dark:bg-slate-900/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Host & Access Controls</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Manage candidate admission, capacity, and device security rules
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
              {error}
            </div>
          )}

          {/* Section 1: Capacity & Waiting Room */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Admission & Capacity
            </h4>

            {/* Waiting Room Admit Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <label htmlFor="requireAdmitToggle" className="text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                    Admit Candidates to Join
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  When enabled, candidates wait in the waiting room until admitted by host.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  id="requireAdmitToggle"
                  type="checkbox"
                  checked={policy.requireAdmit}
                  onChange={(e) => setPolicy({ ...policy, requireAdmit: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-600"></div>
              </label>
            </div>

            {/* Max Candidates Capacity */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <label className="text-xs font-bold text-slate-900 dark:text-white">
                    Maximum Candidate Capacity
                  </label>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Limit how many candidates can join this meeting (leave empty for unlimited).
                </p>
              </div>

              <div className="w-24">
                <input
                  type="number"
                  min="1"
                  max="50"
                  placeholder="Unlimited"
                  value={policy.maxCandidates ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? parseInt(e.target.value, 10) : null;
                    setPolicy({ ...policy, maxCandidates: val });
                  }}
                  className="w-full text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Whitelisted Emails */}
            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <label className="text-xs font-bold text-slate-900 dark:text-white">
                  Invited Candidate Email Whitelist
                </label>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Only candidates signed in with these email addresses can enter. (Separate by comma or new lines)
              </p>
              <textarea
                rows={2}
                placeholder="candidate1@example.com, candidate2@example.com"
                value={policy.allowedEmails ?? ""}
                onChange={(e) => setPolicy({ ...policy, allowedEmails: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          {/* Section 2: Candidate Device & Security Policies */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Candidate Device & Security Requirements
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mandatory items are rigorously checked before candidate joins.
            </p>

            <div className="space-y-2.5">
              {/* Screen Share */}
              <RequirementRow
                icon={<Monitor className="h-4 w-4" />}
                title="Screen Sharing"
                description="Share entire screen for proctoring"
                value={policy.screenShareRequirement}
                onChange={(val) => setPolicy({ ...policy, screenShareRequirement: val })}
              />

              {/* Camera / Video */}
              <RequirementRow
                icon={<Camera className="h-4 w-4" />}
                title="Camera Video"
                description="Live webcam video stream"
                value={policy.cameraRequirement}
                onChange={(val) => setPolicy({ ...policy, cameraRequirement: val })}
              />

              {/* Microphone */}
              <RequirementRow
                icon={<Mic className="h-4 w-4" />}
                title="Microphone Audio"
                description="Candidate speech microphone"
                value={policy.micRequirement}
                onChange={(val) => setPolicy({ ...policy, micRequirement: val })}
              />

              {/* Fullscreen */}
              <RequirementRow
                icon={<Maximize className="h-4 w-4" />}
                title="Full Screen Mode"
                description="Browser proctoring fullscreen enforcement"
                value={policy.fullscreenRequirement}
                onChange={(val) => setPolicy({ ...policy, fullscreenRequirement: val })}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 dark:border-slate-800 px-6 py-3.5 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || saveSuccess}
            className="rounded-xl bg-brand-600 hover:bg-brand-700 text-white px-5 py-2 text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : saveSuccess ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Saved!</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function RequirementRow({
  icon,
  title,
  description,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  value: RequirementLevel;
  onChange: (val: RequirementLevel) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30">
      <div className="flex items-center gap-2.5">
        <div className="h-7 w-7 rounded-lg bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h5 className="text-xs font-bold text-slate-900 dark:text-white">{title}</h5>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>

      <div className="flex items-center gap-1 bg-slate-200/50 dark:bg-slate-800/80 p-0.5 rounded-xl self-end sm:self-auto">
        {REQUIREMENT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
              value === opt.value
                ? opt.value === "MANDATORY"
                  ? "bg-brand-600 text-white shadow-xs"
                  : opt.value === "OPTIONAL"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-stone-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
