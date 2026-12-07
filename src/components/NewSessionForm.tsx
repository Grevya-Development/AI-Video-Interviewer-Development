"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  FileText,
  Clock,
  Timer,
  Sparkles,
  HelpCircle,
  Plus,
  Trash2,
  Loader2,
  Shield,
  ShieldCheck,
  Maximize2,
  Monitor,
  Video,
  Mic,
  Users,
  User,
  Check,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Info,
  Globe,
  Mail,
  Zap,
  RotateCcw,
  Sparkle,
  X,
  Calendar,
  Copy,
} from "lucide-react";

export function formatScheduledDateTime(dateInput?: Date | string | null): string {
  if (!dateInput) return "";
  try {
    const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return "";

    const dateStr = d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }); // e.g. "11 Oct 2026"
    const timeStr = d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }); // e.g. "08:30 AM"
    return `${dateStr}, ${timeStr}`;
  } catch {
    return "";
  }
}

interface NewSessionFormProps {
  initialJobTitle?: string;
  initialJobDescription?: string;
  initialDuration?: string;
  initialScheduledAt?: string;
  initialQuestions?: string[];
  currentUserEmail?: string;
  hrEmails?: string[];
}

type RequirementType = "MANDATORY" | "OPTIONAL" | "NOT_ALLOWED";

const SAMPLE_ROLES = [
  { title: "Senior Full-Stack Engineer", desc: "Design and implement scalable backend APIs (Node.js/PostgreSQL) and rich interactive React frontends. Lead architecture reviews and mentor engineers." },
  { title: "Frontend Developer (React/Next.js)", desc: "Build responsive, high-performance web applications using Next.js, TypeScript, and modern CSS. Collaborate closely with product and UI/UX design teams." },
  { title: "AI / ML Solutions Engineer", desc: "Integrate LLM pipelines, RAG systems, and real-time inference models into production customer workflows. Evaluate latency, accuracy, and safety." },
  { title: "Product Manager - Core Platform", desc: "Define platform roadmap, gather customer feedback, prioritize sprint backlogs, and run discovery with cross-functional engineering teams." },
];

const SUGGESTED_QUESTIONS = [
  "Walk me through the most technically challenging project you have architected.",
  "How do you approach debugging high-latency bottlenecks in distributed web applications?",
  "Describe a scenario where you had a strong technical disagreement with a teammate. How did you resolve it?",
  "What strategies do you use for reliable testing, CI/CD, and zero-downtime deployments?",
  "How do you balance fast iteration with long-term system maintainability and code quality?",
];

const DURATION_PRESETS = [
  { label: "15 mins", value: "15", desc: "Quick Screening", icon: Zap, popular: false },
  { label: "30 mins", value: "30", desc: "Standard Technical", icon: Clock, popular: true },
  { label: "45 mins", value: "45", desc: "In-Depth Assessment", icon: Timer, popular: false },
  { label: "60 mins", value: "60", desc: "Comprehensive Panel", icon: Briefcase, popular: false },
  { label: "Open-ended", value: "", desc: "No Time Limit (Count Up)", icon: Globe, popular: false },
];

const CAPACITY_PRESETS = [
  { label: "1-on-1 Solo", value: "1", desc: "1 Candidate max (Private evaluation)", icon: User },
  { label: "Small Group", value: "3", desc: "Up to 3 Candidates", icon: Users },
  { label: "Batch Assessment", value: "5", desc: "Up to 5 Candidates", icon: Users },
  { label: "Open Room", value: "", desc: "Unlimited Candidates", icon: Globe },
];

export function NewSessionForm({
  initialJobTitle = "",
  initialJobDescription = "",
  initialDuration = "",
  initialScheduledAt = "",
  initialQuestions,
  currentUserEmail = "",
  hrEmails = [],
}: NewSessionFormProps = {}) {
  const router = useRouter();

  // Wizard Step (1 to 5)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Form State
  const [jobTitle, setJobTitle] = useState(initialJobTitle);
  const [jobDescription, setJobDescription] = useState(initialJobDescription);

  // Schedule State (Default to IMMEDIATE)
  const [scheduleType, setScheduleType] = useState<"SCHEDULED" | "IMMEDIATE">(
    initialScheduledAt ? "SCHEDULED" : "IMMEDIATE"
  );
  const [scheduledDateInput, setScheduledDateInput] = useState<string>(() => {
    if (initialScheduledAt) {
      try {
        const d = new Date(initialScheduledAt);
        const offset = d.getTimezoneOffset() * 60000;
        return new Date(d.getTime() - offset).toISOString().slice(0, 16);
      } catch {
        return "";
      }
    }
    // Default to 1 hour from now
    const d = new Date(Date.now() + 60 * 60 * 1000);
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 16);
  });

  const [duration, setDuration] = useState<string>(initialDuration);
  const [isCustomDuration, setIsCustomDuration] = useState<boolean>(
    Boolean(initialDuration && !DURATION_PRESETS.some((p) => p.value === initialDuration))
  );
  const [customDurationInput, setCustomDurationInput] = useState<string>(
    initialDuration && !DURATION_PRESETS.some((p) => p.value === initialDuration)
      ? initialDuration
      : ""
  );

  const [questions, setQuestions] = useState<string[]>(
    initialQuestions && initialQuestions.length > 0 ? initialQuestions : [""]
  );

  // Guardrails / Proctoring State
  const [fullscreenRequirement, setFullscreenRequirement] = useState<RequirementType>("MANDATORY");
  const [screenShareRequirement, setScreenShareRequirement] = useState<RequirementType>("OPTIONAL");
  const [cameraRequirement, setCameraRequirement] = useState<RequirementType>("MANDATORY");
  const [micRequirement, setMicRequirement] = useState<RequirementType>("MANDATORY");
  const [requireAdmit, setRequireAdmit] = useState<boolean>(false);

  // Capacity & Access State
  const [maxCandidates, setMaxCandidates] = useState<string>("");
  const [isCustomCapacity, setIsCustomCapacity] = useState<boolean>(false);
  const [allowedEmailsList, setAllowedEmailsList] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState<string>("");
  const [emailError, setEmailError] = useState<string | null>(null);

  // Post-Creation / Scheduled Confirmation State
  const [createdSession, setCreatedSession] = useState<{
    id: string;
    jobTitle: string;
    candidateUrl: string;
    hrUrl: string;
    scheduledAt: string | null;
    durationMinutes: number | null;
    scheduleType: "SCHEDULED" | "IMMEDIATE";
  } | null>(null);
  const [copied, setCopied] = useState(false);

  function handleAddEmail() {
    setEmailError(null);
    const raw = emailInput.trim();
    if (!raw) return;

    // Support comma, semicolon, space, or newline separated multi-paste
    const parsed = raw
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = parsed.find((e) => !emailRegex.test(e));
    if (invalid) {
      setEmailError(`"${invalid}" is not a valid email address.`);
      return;
    }

    const myEmail = currentUserEmail?.toLowerCase();
    const hrSet = new Set((hrEmails || []).map((e) => e.toLowerCase()));
    if (myEmail) hrSet.add(myEmail);

    for (const email of parsed) {
      if (myEmail && email === myEmail) {
        setEmailError("You cannot add your own email address to the candidate whitelist.");
        return;
      }
      if (hrSet.has(email)) {
        setEmailError(`"${email}" belongs to a recruiter/HR account. You cannot add your own or recruiter emails.`);
        return;
      }
    }

    setAllowedEmailsList((prev) => {
      const existing = new Set(prev.map((e) => e.toLowerCase()));
      const newItems = parsed.filter((e) => !existing.has(e));
      return [...prev, ...newItems];
    });

    setEmailInput("");
  }

  function handleRemoveEmail(index: number) {
    setAllowedEmailsList((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleClearAllEmails() {
    setAllowedEmailsList([]);
    setEmailError(null);
  }

  // Co-Host HR State
  const [coHostEmailsList, setCoHostEmailsList] = useState<string[]>([]);
  const [coHostEmailInput, setCoHostEmailInput] = useState<string>("");
  const [coHostEmailError, setCoHostEmailError] = useState<string | null>(null);

  function handleAddCoHostEmail() {
    setCoHostEmailError(null);
    const raw = coHostEmailInput.trim();
    if (!raw) return;

    const parsed = raw
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = parsed.find((e) => !emailRegex.test(e));
    if (invalid) {
      setCoHostEmailError(`"${invalid}" is not a valid email address.`);
      return;
    }

    setCoHostEmailsList((prev) => {
      const existing = new Set(prev.map((e) => e.toLowerCase()));
      const newItems = parsed.filter((e) => !existing.has(e));
      return [...prev, ...newItems];
    });

    setCoHostEmailInput("");
  }

  function handleRemoveCoHostEmail(index: number) {
    setCoHostEmailsList((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleClearAllCoHostEmails() {
    setCoHostEmailsList([]);
    setCoHostEmailError(null);
  }

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = [
    { num: 1, label: "Role & Basics", icon: Briefcase },
    { num: 2, label: "Schedule & Time", icon: Calendar },
    { num: 3, label: "Questions", icon: HelpCircle },
    { num: 4, label: "Proctoring", icon: Shield },
    { num: 5, label: "Capacity & Launch", icon: Users },
  ];

  // Helper for Step 1 validation
  function validateStep1(): boolean {
    setError(null);
    if (!jobTitle.trim()) {
      setError("Please enter an interview or job role title before proceeding.");
      return false;
    }
    if (!jobDescription.trim()) {
      setError("Please provide a brief job description or interview overview.");
      return false;
    }
    return true;
  }

  function handleNext() {
    setError(null);
    if (currentStep === 1) {
      if (!validateStep1()) return;
    }
    if (currentStep < 5) {
      setCurrentStep((prev) => prev + 1);
    }
  }

  function handleBack() {
    setError(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  }

  // AI Question Generation
  async function generateQuestions() {
    setError(null);
    if (!jobTitle.trim() || !jobDescription.trim()) {
      setError("Please define a job title and description in Step 1 first.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: jobTitle.trim(),
          jobDescription: jobDescription.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Could not generate questions");
      }
      const generated: string[] = data.questions ?? [];
      setQuestions((prev) => {
        const manual = prev.map((q) => q.trim()).filter(Boolean);
        return [...manual, ...generated];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate questions");
    } finally {
      setGenerating(false);
    }
  }

  function updateQuestion(i: number, value: string) {
    setQuestions((qs) => qs.map((q, idx) => (idx === i ? value : q)));
  }

  function addQuestion(text = "") {
    setQuestions((qs) => [...qs, text]);
  }

  function removeQuestion(i: number) {
    setQuestions((qs) => (qs.length === 1 ? [""] : qs.filter((_, idx) => idx !== i)));
  }

  function insertSampleRole(role: (typeof SAMPLE_ROLES)[0]) {
    setJobTitle(role.title);
    setJobDescription(role.desc);
    setError(null);
  }

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);

    const cleanedQuestions = questions.map((q) => q.trim()).filter(Boolean);

    if (!jobTitle.trim() || !jobDescription.trim()) {
      setCurrentStep(1);
      setError("Job title and description are required.");
      return;
    }

    setSubmitting(true);
    try {
      const durationNum =
        duration && !isNaN(Number(duration)) && Number(duration) > 0
          ? Math.round(Number(duration))
          : null;
      const capacityNum =
        maxCandidates && !isNaN(Number(maxCandidates)) && Number(maxCandidates) > 0
          ? Math.round(Number(maxCandidates))
          : null;

      const scheduledAtIso =
        scheduleType === "SCHEDULED" && scheduledDateInput
          ? new Date(scheduledDateInput).toISOString()
          : null;

      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: jobTitle.trim(),
          jobDescription: jobDescription.trim(),
          durationMinutes: durationNum,
          questions: cleanedQuestions,
          maxCandidates: capacityNum,
          requireAdmit,
          allowedEmails: allowedEmailsList.length > 0 ? allowedEmailsList.join(", ") : null,
          coHostEmails: coHostEmailsList.length > 0 ? coHostEmailsList.join(", ") : null,
          screenShareRequirement,
          cameraRequirement,
          micRequirement,
          fullscreenRequirement,
          scheduledAt: scheduledAtIso,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.session) {
        throw new Error(data?.error ?? "Failed to create interview session");
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const sessionId = data.session.id;
      const candidateToken = data.session.candidateToken || sessionId;
      const candidateUrl = `${origin}/join/${candidateToken}`;
      const hrUrl = `/interview/${sessionId}`;

      setCreatedSession({
        id: sessionId,
        jobTitle: data.session.jobTitle || jobTitle.trim(),
        candidateUrl,
        hrUrl,
        scheduledAt: scheduledAtIso,
        durationMinutes: durationNum,
        scheduleType,
      });
      setSubmitting(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong while launching the session");
      setSubmitting(false);
    }
  }

  const validQuestionsCount = questions.map((q) => q.trim()).filter(Boolean).length;

  if (createdSession) {
    const formattedScheduled = createdSession.scheduledAt
      ? formatScheduledDateTime(createdSession.scheduledAt)
      : null;

    return (
      <div className="card p-6 sm:p-8 max-w-2xl mx-auto text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="h-16 w-16 rounded-3xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/25 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/10">
          <Check className="h-8 w-8 stroke-[3]" />
        </div>

        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 mb-3">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {createdSession.scheduleType === "SCHEDULED" ? "Interview Successfully Created" : "Interview Room Ready"}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {createdSession.jobTitle}
          </h2>

          {formattedScheduled ? (
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#02A4EF]/10 border border-[#02A4EF]/25 text-[#02A4EF] dark:text-[#02A4EF] text-xs sm:text-sm font-bold">
              <Calendar className="h-4 w-4" />
              <span>{formattedScheduled}</span>
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-stone-500 dark:text-slate-400 mt-2">
              Instant interview room is provisioned and ready for candidates.
            </p>
          )}
        </div>

        {/* Candidate Invite Link Box */}
        <div className="w-full p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm text-left space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-stone-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#02A4EF]" />
              Candidate Join Link
            </span>
            <span className="text-[10px] text-stone-400 dark:text-slate-500">Share with applicants</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={createdSession.candidateUrl}
              className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none select-all"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdSession.candidateUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-black dark:hover:bg-slate-100 text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-2">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="w-full sm:w-auto flex-1 btn-secondary py-3 text-xs sm:text-sm font-semibold justify-center"
          >
            Go to Dashboard
          </button>
          <button
            type="button"
            onClick={() => router.push(createdSession.hrUrl)}
            className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#02A4EF] hover:bg-[#0188C8] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#02A4EF]/25 transition-all cursor-pointer active:scale-95"
          >
            <Video className="h-4 w-4" />
            <span>Enter Room Now</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Step Progress Tracker */}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#02A4EF] dark:text-[#02A4EF]">
            Step {currentStep} of 5
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {steps[currentStep - 1].label}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-[#02A4EF] to-[#0188C8] transition-all duration-300 ease-out rounded-full"
            style={{ width: `${(currentStep / 5) * 100}%` }}
          />
        </div>

        {/* Step Pills on Larger Screens */}
        <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2">
          {steps.map((step) => {
            const Icon = step.icon;
            const isCompleted = currentStep > step.num;
            const isCurrent = currentStep === step.num;

            return (
              <button
                key={step.num}
                type="button"
                onClick={() => {
                  if (step.num < currentStep) setCurrentStep(step.num);
                  else if (step.num > currentStep && validateStep1()) setCurrentStep(step.num);
                }}
                disabled={step.num > currentStep && !jobTitle.trim()}
                className={`group flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 rounded-xl p-2 sm:px-3 text-left transition-all ${
                  isCurrent
                    ? "bg-[#02A4EF]/10 border border-[#02A4EF]/40 text-[#02A4EF] dark:bg-[#02A4EF]/20 dark:text-[#02A4EF] font-semibold"
                    : isCompleted
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 cursor-pointer hover:bg-emerald-100/60"
                    : "bg-slate-50/50 dark:bg-slate-900/40 border border-transparent text-slate-400 dark:text-slate-600 opacity-70"
                }`}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all ${
                    isCurrent
                      ? "bg-[#02A4EF] text-white shadow-sm"
                      : isCompleted
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Icon className="h-3.5 w-3.5" />}
                </div>
                <span className="hidden md:inline text-xs font-medium truncate">
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Content Container */}
      <div className="card p-5 sm:p-7 shadow-sm transition-all">
        {/* ========================================================================= */}
        {/* STEP 1: MEETING TITLE & DESCRIPTION */}
        {/* ========================================================================= */}
        {currentStep === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#02A4EF]/20 to-indigo-500/20 text-[#02A4EF] dark:text-[#02A4EF] border border-[#02A4EF]/30">
                <Briefcase className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  What is this interview for?
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Set a clear role title and overview. This guides the AI question generator and candidate context.
                </p>
              </div>
            </div>

            {/* Quick Preset Role Suggestions */}
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                Quick Template Presets
              </span>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_ROLES.map((role, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => insertSampleRole(role)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#02A4EF] hover:text-[#02A4EF] dark:hover:border-[#02A4EF] dark:hover:text-[#02A4EF] transition"
                  >
                    <Sparkles className="h-3 w-3 text-[#02A4EF]" />
                    {role.title.split(" (")[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Role Title Input */}
            <div>
              <label className="label" htmlFor="jobTitle">
                Interview / Role Title <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Briefcase className="h-4 w-4" />
                </div>
                <input
                  id="jobTitle"
                  type="text"
                  className="input pl-10"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Backend Engineer or Technical Screen"
                  autoFocus
                />
              </div>
            </div>

            {/* Role Description Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0" htmlFor="jd">
                  Role Description & Expectations <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  {jobDescription.length} characters
                </span>
              </div>
              <div className="relative">
                <textarea
                  id="jd"
                  rows={5}
                  className="input resize-y"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Describe key responsibilities, required skills, coding stack, or specific scenarios you want to evaluate during the interview..."
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Tip: A detailed job description produces significantly more accurate AI-generated interview questions.
              </p>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: SCHEDULE & DURATION */}
        {/* ========================================================================= */}
        {currentStep === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-500 border border-amber-500/30">
                <Calendar className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  When is this interview scheduled?
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Set a future date & time or start immediately. Candidates can only enter after the scheduled time.
                </p>
              </div>
            </div>

            {/* Schedule Type Segmented Selector */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Interview Start Timing
                </span>
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setScheduleType("IMMEDIATE")}
                    className={`px-3.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                      scheduleType === "IMMEDIATE"
                        ? "bg-[#02A4EF] text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Start Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleType("SCHEDULED")}
                    className={`px-3.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                      scheduleType === "SCHEDULED"
                        ? "bg-[#02A4EF] text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Schedule for Later
                  </button>
                </div>
              </div>

              {scheduleType === "SCHEDULED" ? (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative flex-1">
                      <input
                        type="datetime-local"
                        value={scheduledDateInput}
                        onChange={(e) => setScheduledDateInput(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                        className="input text-sm font-semibold"
                      />
                    </div>
                  </div>

                  {/* Quick Preset Timing Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-400">Quick set:</span>
                    {[
                      {
                        label: "+1 Hour",
                        getter: () => {
                          const d = new Date(Date.now() + 60 * 60 * 1000);
                          const offset = d.getTimezoneOffset() * 60000;
                          return new Date(d.getTime() - offset).toISOString().slice(0, 16);
                        },
                      },
                      {
                        label: "+3 Hours",
                        getter: () => {
                          const d = new Date(Date.now() + 3 * 60 * 60 * 1000);
                          const offset = d.getTimezoneOffset() * 60000;
                          return new Date(d.getTime() - offset).toISOString().slice(0, 16);
                        },
                      },
                      {
                        label: "Tomorrow 10:00 AM",
                        getter: () => {
                          const d = new Date();
                          d.setDate(d.getDate() + 1);
                          d.setHours(10, 0, 0, 0);
                          const offset = d.getTimezoneOffset() * 60000;
                          return new Date(d.getTime() - offset).toISOString().slice(0, 16);
                        },
                      },
                      {
                        label: "Tomorrow 2:00 PM",
                        getter: () => {
                          const d = new Date();
                          d.setDate(d.getDate() + 1);
                          d.setHours(14, 0, 0, 0);
                          const offset = d.getTimezoneOffset() * 60000;
                          return new Date(d.getTime() - offset).toISOString().slice(0, 16);
                        },
                      },
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setScheduledDateInput(preset.getter())}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#02A4EF] hover:text-[#02A4EF] transition cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 p-3 text-xs text-blue-900 dark:text-blue-300 flex items-start gap-2">
                    <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#02A4EF]" />
                    <span>
                      Candidates opening the invite link before the scheduled time will wait in the preflight lobby. The room automatically unlocks when the scheduled start time arrives.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 p-3 text-xs text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>The room will be active immediately after creation for instant candidate entry.</span>
                </div>
              )}
            </div>

            {/* Target Duration Section */}
            <div className="pt-2">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Target Session Duration
                </h3>
              </div>

              {/* Preset Duration Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {DURATION_PRESETS.map((preset, idx) => {
                  const isSelected = !isCustomDuration && duration === preset.value;
                  const Icon = preset.icon;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setIsCustomDuration(false);
                        setDuration(preset.value);
                      }}
                      className={`relative flex flex-col items-start p-4 rounded-2xl border text-left transition-all duration-200 ${
                        isSelected
                          ? "border-[#02A4EF] bg-[#02A4EF]/5 dark:bg-[#02A4EF]/15 ring-2 ring-[#02A4EF]/20 shadow-sm"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      {preset.popular && (
                        <span className="absolute top-3 right-3 rounded-full bg-[#02A4EF]/15 text-[#02A4EF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                          Popular
                        </span>
                      )}
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl mb-3 ${
                          isSelected
                            ? "bg-[#02A4EF] text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-base font-bold text-slate-900 dark:text-white">
                        {preset.label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {preset.desc}
                      </span>
                    </button>
                  );
                })}

                {/* Custom Duration Card */}
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomDuration(true);
                    if (customDurationInput) setDuration(customDurationInput);
                  }}
                  className={`flex flex-col items-start p-4 rounded-2xl border text-left transition-all duration-200 ${
                    isCustomDuration
                      ? "border-[#02A4EF] bg-[#02A4EF]/5 dark:bg-[#02A4EF]/15 ring-2 ring-[#02A4EF]/20 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl mb-3 ${
                      isCustomDuration
                        ? "bg-[#02A4EF] text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Timer className="h-5 w-5" />
                  </div>
                  <span className="text-base font-bold text-slate-900 dark:text-white">
                    Custom Length
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Specify exact minutes
                  </span>
                </button>
              </div>

              {/* Custom Input Field when Custom is chosen */}
              {isCustomDuration && (
                <div className="mt-3 p-4 rounded-2xl border border-[#02A4EF]/30 bg-[#02A4EF]/5 dark:bg-[#02A4EF]/10 space-y-2 animate-in fade-in duration-150">
                  <label className="label text-xs" htmlFor="customMinutes">
                    Enter Custom Duration (Minutes)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="customMinutes"
                      type="number"
                      min={1}
                      max={480}
                      value={customDurationInput}
                      onChange={(e) => {
                        setCustomDurationInput(e.target.value);
                        setDuration(e.target.value);
                      }}
                      placeholder="e.g. 75"
                      className="input w-36 text-base font-semibold"
                      autoFocus
                    />
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      minutes
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: INTERVIEW QUESTIONS (OPTIONAL / AI GENERATED) */}
        {/* ========================================================================= */}
        {currentStep === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 text-purple-500 border border-purple-500/30">
                  <HelpCircle className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      Interview Questions
                    </h2>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Optional
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Add tailored prompts, generate them automatically with AI, or skip to ask freely.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={generateQuestions}
                disabled={generating}
                className="btn-secondary text-xs px-3.5 py-2 font-semibold text-[#02A4EF] dark:text-[#02A4EF] border-[#02A4EF]/30 hover:bg-[#02A4EF]/10 shrink-0"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#02A4EF]" />
                )}
                {generating ? "Generating..." : "Generate from JD with AI"}
              </button>
            </div>

            {/* Quick Suggestion Prompts */}
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                Click to Add Suggested Questions
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => addQuestion(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 transition"
                  >
                    <Plus className="h-3 w-3 text-[#02A4EF]" />
                    <span className="truncate max-w-[280px] sm:max-w-xs">{q}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Questions List */}
            <div className="space-y-2.5">
              {questions.map((q, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 group p-1 rounded-xl transition hover:bg-slate-50 dark:hover:bg-slate-900/40"
                >
                  <span className="w-6 text-right text-xs font-bold text-slate-400 select-none">
                    {i + 1}.
                  </span>
                  <input
                    type="text"
                    className="input flex-1"
                    value={q}
                    onChange={(e) => updateQuestion(i, e.target.value)}
                    placeholder={`e.g. Question #${i + 1} for ${jobTitle || "candidate"}...`}
                  />
                  <button
                    type="button"
                    onClick={() => removeQuestion(i)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition shrink-0"
                    title="Remove question"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => addQuestion()}
                className="btn-ghost text-xs font-semibold text-[#02A4EF] dark:text-[#02A4EF] px-3 py-1.5"
              >
                <Plus className="h-4 w-4" /> Add another question
              </button>

              {validQuestionsCount === 0 && (
                <span className="text-xs text-slate-400 italic">
                  No questions? You can skip this step or add them later in the room.
                </span>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 4: PROCTORING & DEVICE GUARDRAILS */}
        {/* ========================================================================= */}
        {currentStep === 4 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-500 border border-emerald-500/30">
                <Shield className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Candidate Device & Proctoring Guardrails
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Enforce hardware preflight checks and anti-cheat constraints before candidates enter.
                </p>
              </div>
            </div>

            {/* Guardrails Control Cards */}
            <div className="space-y-3.5">
              {/* 1. Full Screen */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    <Maximize2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Full-Screen Mode
                      </h4>
                      <span className="rounded-md bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase">
                        Anti-Cheat
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Forces candidate into full-screen. Alerts interviewer if they exit full-screen or switch tabs.
                    </p>
                  </div>
                </div>

                {/* 2-State Segmented Selector: Enabled & Disabled */}
                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFullscreenRequirement("MANDATORY")}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                      fullscreenRequirement === "MANDATORY"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Enabled
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullscreenRequirement("NOT_ALLOWED")}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                      fullscreenRequirement !== "MANDATORY"
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Disabled
                  </button>
                </div>
              </div>

              {/* 2. Screen Share */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Screen Sharing
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Candidate streams entire screen for live coding, IDE reviews, or portfolio walkthroughs.
                    </p>
                  </div>
                </div>

                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setScreenShareRequirement("MANDATORY")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      screenShareRequirement === "MANDATORY"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Mandatory
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenShareRequirement("OPTIONAL")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      screenShareRequirement === "OPTIONAL"
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Optional
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenShareRequirement("NOT_ALLOWED")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      screenShareRequirement === "NOT_ALLOWED"
                        ? "bg-red-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Disabled
                  </button>
                </div>
              </div>

              {/* 3. Camera / Webcam */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
                    <Video className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Webcam / Video
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Candidate video feed for identity confirmation and real-time interaction.
                    </p>
                  </div>
                </div>

                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCameraRequirement("MANDATORY")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      cameraRequirement === "MANDATORY"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Mandatory
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraRequirement("OPTIONAL")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      cameraRequirement === "OPTIONAL"
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Optional
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraRequirement("NOT_ALLOWED")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      cameraRequirement === "NOT_ALLOWED"
                        ? "bg-red-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Disabled
                  </button>
                </div>
              </div>

              {/* 4. Microphone */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                    <Mic className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Microphone / Voice
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Required for live audio transcription and AI follow-up suggestions.
                    </p>
                  </div>
                </div>

                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMicRequirement("MANDATORY")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      micRequirement === "MANDATORY"
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Mandatory
                  </button>
                  <button
                    type="button"
                    onClick={() => setMicRequirement("OPTIONAL")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      micRequirement === "OPTIONAL"
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Optional
                  </button>
                  <button
                    type="button"
                    onClick={() => setMicRequirement("NOT_ALLOWED")}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      micRequirement === "NOT_ALLOWED"
                        ? "bg-red-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Disabled
                  </button>
                </div>
              </div>

              {/* 5. Waiting Room Host Admission */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Waiting Room & Host Admission
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Keep candidates in a private lobby until the interviewer admits them.
                    </p>
                  </div>
                </div>

                <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRequireAdmit(true)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      requireAdmit
                        ? "bg-[#02A4EF] text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Require Admit
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequireAdmit(false)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                      !requireAdmit
                        ? "bg-slate-700 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Direct Join
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 5: CAPACITY, ACCESS & SUMMARY LAUNCH */}
        {/* ========================================================================= */}
        {currentStep === 5 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-[#02A4EF] dark:text-[#02A4EF] border border-[#02A4EF]/30">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  How many members can join?
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Set candidate room capacity and optional email whitelist restrictions.
                </p>
              </div>
            </div>

            {/* Capacity Presets Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CAPACITY_PRESETS.map((preset, idx) => {
                const isSelected = !isCustomCapacity && maxCandidates === preset.value;
                const Icon = preset.icon;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setIsCustomCapacity(false);
                      setMaxCandidates(preset.value);
                    }}
                    className={`flex flex-col items-start p-4 rounded-2xl border text-left transition-all duration-200 ${
                      isSelected
                        ? "border-[#02A4EF] bg-[#02A4EF]/5 dark:bg-[#02A4EF]/15 ring-2 ring-[#02A4EF]/20 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl mb-3 ${
                        isSelected
                          ? "bg-[#02A4EF] text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Capacity Stepper */}
            <div className="flex items-center gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Or set custom member limit:
              </span>
              <input
                type="number"
                min={1}
                max={50}
                value={maxCandidates}
                onChange={(e) => {
                  setIsCustomCapacity(true);
                  setMaxCandidates(e.target.value);
                }}
                placeholder="Unlimited"
                className="input w-32 text-xs font-semibold"
              />
              <span className="text-xs text-slate-400">
                (Leave blank for unlimited candidates)
              </span>
            </div>

            {/* Email Whitelist Section */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/15 text-[#02A4EF]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <label className="label mb-0 text-xs font-bold text-slate-900 dark:text-white" htmlFor="emailInput">
                      Candidate Email Whitelist (Optional)
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Only candidates with these emails will be allowed to enter the interview.
                    </p>
                  </div>
                </div>
                {allowedEmailsList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllEmails}
                    className="text-[11px] font-semibold text-slate-400 hover:text-red-500 transition cursor-pointer"
                  >
                    Clear all ({allowedEmailsList.length})
                  </button>
                )}
              </div>

              {/* Email Input Box & Add Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    id="emailInput"
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddEmail();
                      }
                    }}
                    placeholder="Type candidate email (e.g. candidate@gmail.com) and click Add"
                    className="input pl-10 text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddEmail}
                  className="btn bg-slate-900 text-white hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] dark:text-white text-xs px-4 py-2.5 rounded-xl font-bold shrink-0 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {emailError && (
                <p className="text-xs text-red-500 font-medium animate-in fade-in duration-150">
                  {emailError}
                </p>
              )}

              {/* Added Email Badges List (Black Labels below) */}
              {allowedEmailsList.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Whitelisted Emails ({allowedEmailsList.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                    {allowedEmailsList.map((email, idx) => (
                      <div
                        key={idx}
                        className="group inline-flex items-center gap-2 rounded-full bg-black dark:bg-slate-950 text-white px-3.5 py-1.5 text-xs font-medium border border-slate-800 shadow-sm animate-in fade-in zoom-in-95 duration-150"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"></span>
                        <span className="max-w-[220px] sm:max-w-xs truncate">{email}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveEmail(idx)}
                          className="rounded-full p-0.5 text-slate-400 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
                          title={`Remove ${email}`}
                          aria-label={`Remove ${email}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 italic">
                  No email restrictions added. Anyone with the candidate link can join.
                </p>
              )}
            </div>

            {/* Co-Host HR Section */}
            <div className="p-4 sm:p-5 rounded-2xl border border-purple-200/80 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/20 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <label className="label mb-0 text-xs font-bold text-slate-900 dark:text-white" htmlFor="coHostEmailInput">
                      Co-Host Interviewers / HR Team (Optional)
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Invite additional HR interviewers by email. They will receive an invitation link and full host permissions to conduct, evaluate, and admit candidates.
                    </p>
                  </div>
                </div>
                {coHostEmailsList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllCoHostEmails}
                    className="text-[11px] font-semibold text-slate-400 hover:text-red-500 transition cursor-pointer"
                  >
                    Clear all ({coHostEmailsList.length})
                  </button>
                )}
              </div>

              {/* Co-Host Email Input Box & Add Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    id="coHostEmailInput"
                    type="email"
                    value={coHostEmailInput}
                    onChange={(e) => {
                      setCoHostEmailInput(e.target.value);
                      if (coHostEmailError) setCoHostEmailError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCoHostEmail();
                      }
                    }}
                    placeholder="Type co-host HR email (e.g. colleague@company.com) and click Add"
                    className="input pl-10 text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCoHostEmail}
                  className="btn bg-purple-600 text-white hover:bg-purple-700 dark:bg-purple-600 dark:hover:bg-purple-500 text-xs px-4 py-2.5 rounded-xl font-bold shrink-0 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Co-Host
                </button>
              </div>

              {coHostEmailError && (
                <p className="text-xs text-red-500 font-medium animate-in fade-in duration-150">
                  {coHostEmailError}
                </p>
              )}

              {/* Added Co-Host Badges List */}
              {coHostEmailsList.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                      Co-Host Interviewers ({coHostEmailsList.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                    {coHostEmailsList.map((email, idx) => (
                      <div
                        key={idx}
                        className="group inline-flex items-center gap-2 rounded-full bg-purple-950/90 text-purple-100 px-3.5 py-1.5 text-xs font-medium border border-purple-800 shadow-sm animate-in fade-in zoom-in-95 duration-150"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shrink-0"></span>
                        <span className="max-w-[220px] sm:max-w-xs truncate">{email}</span>
                        <span className="text-[10px] bg-purple-800/70 text-purple-200 px-1.5 py-0.5 rounded-md uppercase font-bold">Host</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCoHostEmail(idx)}
                          className="rounded-full p-0.5 text-purple-300 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
                          title={`Remove ${email}`}
                          aria-label={`Remove ${email}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 italic">
                  No co-hosts added. Only your account will have initial host permissions (you can still invite team members later).
                </p>
              )}
            </div>

            {/* Final Launch Summary Card */}
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <h3 className="text-sm font-bold">Interview Ready for Launch</h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-1 text-xs">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Schedule
                  </span>
                  <span className="font-semibold text-[#02A4EF] dark:text-[#02A4EF] truncate block">
                    {scheduleType === "SCHEDULED" && scheduledDateInput
                      ? formatScheduledDateTime(scheduledDateInput)
                      : "Immediate"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Duration
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {duration ? `${duration} mins` : "Open-ended"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Questions
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {validQuestionsCount > 0 ? `${validQuestionsCount} planned` : "Free-form"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Capacity
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {maxCandidates ? `${maxCandidates} cand.` : "Unlimited"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Waiting Room
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {requireAdmit ? "Enabled" : "Direct"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Candidate List
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate block">
                    {allowedEmailsList.length > 0
                      ? `${allowedEmailsList.length} Whitelisted`
                      : "Open Link"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 p-2.5 col-span-2 sm:col-span-1">
                  <span className="text-[10px] uppercase font-bold text-purple-500 dark:text-purple-400 block">
                    Co-Hosts
                  </span>
                  <span className="font-semibold text-purple-700 dark:text-purple-300 truncate block">
                    {coHostEmailsList.length > 0
                      ? `${coHostEmailsList.length} Invited`
                      : "Solo Host"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Inline Error Display */}
        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-sm text-red-700 dark:text-red-300 animate-in fade-in duration-150">
            <Info className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Wizard Footer Navigation Controls */}
        <div className="mt-8 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="btn-secondary w-full sm:w-auto px-4 py-2 text-xs font-semibold"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="btn-ghost w-full sm:w-auto px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {/* Skip Button for Step 3 (Questions) */}
            {currentStep === 3 && (
              <button
                type="button"
                onClick={() => {
                  setCurrentStep(4);
                }}
                className="btn-ghost text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 px-3 py-2"
              >
                Skip questions
              </button>
            )}

            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                className="btn-primary w-full sm:w-auto px-6 py-2.5 text-sm font-semibold shadow-md"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={submitting}
                className="btn-primary w-full sm:w-auto px-7 py-2.5 text-sm font-bold bg-gradient-to-r from-[#02A4EF] to-[#0188C8] hover:from-[#0188C8] hover:to-[#0174ab] text-white shadow-lg shadow-[#02A4EF]/20"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating room...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Create Interview
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
