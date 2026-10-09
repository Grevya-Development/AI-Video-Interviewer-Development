import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Brand } from "@/components/Brand";
import { GrevyaStripe } from "@/components/GrevyaStripe";
import {
  Video,
  Sparkles,
  ShieldCheck,
  FileBarChart,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Mic,
  Eye,
  Clock,
  Layers,
  Lock,
  Zap,
  Users,
  ChevronRight,
  ExternalLink,
  Building2,
  GraduationCap,
} from "lucide-react";

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-[#02A4EF]/25 selection:text-slate-900 overflow-x-hidden">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 pb-20 sm:pt-20 sm:pb-28">
        {/* Subtle background ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 -z-10 transform-gpu overflow-hidden blur-3xl"
        >
          <div
            className="relative left-[calc(50%-18rem)] aspect-[1155/678] w-[42rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#02A4EF]/15 to-[#80BA01]/10 opacity-60"
            style={{
              clipPath:
                "polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)",
            }}
          />
        </div>

        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          {/* Grevya Pill Tag */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs mb-8 transition-transform hover:scale-[1.02]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#80BA01] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#80BA01]" />
            </span>
            <span className="text-slate-600">Grevya AI Interviewer</span>
            <span className="text-slate-300">·</span>
            <span className="text-[#02A4EF] font-bold">Autonomous Hiring Intelligence</span>
          </div>

          {/* Grevya Editorial Headline */}
          <h1 className="font-sans text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl lg:text-7xl leading-[1.08]">
            Autonomous AI Video Interviews.
            <br />
            <span className="text-[#02A4EF]">From first hello to hire.</span>
          </h1>

          {/* Lead Subtitle */}
          <p className="mx-auto mt-7 max-w-2xl text-pretty text-base sm:text-lg text-stone-600 leading-relaxed font-normal">
            Grevya AI Interviewer autonomously conducts high-signal technical and
            behavioral assessments with real-time WebRTC, voice transcription,
            adaptive Groq Llama-3 follow-ups, and automated proctoring guardrails.
          </p>

          {/* Action CTAs */}
          <div className="mt-10 flex flex-wrap justify-center items-center gap-3 sm:gap-4">
            {user ? (
              user.role === "CANDIDATE" ? (
                <>
                  <Link
                    href="/candidate/dashboard"
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-black text-white px-7 py-3.5 text-sm font-semibold transition-all shadow-sm hover:shadow active:scale-95"
                  >
                    <GraduationCap className="w-4 h-4 text-[#80BA01]" />
                    <span>Go to Candidate Portal</span>
                    <ArrowRight className="w-4 h-4 text-[#80BA01]" />
                  </Link>
                  <Link
                    href="/candidate/dashboard#device-check"
                    className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white hover:bg-[#F3EFEA] text-slate-800 px-6 py-3.5 text-sm font-semibold transition-all shadow-2xs active:scale-95"
                  >
                    <span>Test Microphone & Camera</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-black text-white px-7 py-3.5 text-sm font-semibold transition-all shadow-sm hover:shadow active:scale-95"
                  >
                    <Building2 className="w-4 h-4 text-[#02A4EF]" />
                    <span>Go to Recruiter Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-[#02A4EF]" />
                  </Link>
                  <Link
                    href="/dashboard/new"
                    className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white hover:bg-[#F3EFEA] text-slate-800 px-6 py-3.5 text-sm font-semibold transition-all shadow-2xs active:scale-95"
                  >
                    <span>Create New Interview</span>
                  </Link>
                </>
              )
            ) : (
              <>
                <Link
                  href="/login?role=hr"
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-black text-white px-7 py-3.5 text-sm font-semibold transition-all shadow-sm hover:shadow active:scale-95"
                >
                  <Building2 className="w-4 h-4 text-[#02A4EF]" />
                  <span>Recruiter Portal</span>
                  <ArrowRight className="w-4 h-4 text-[#02A4EF]" />
                </Link>
                <Link
                  href="/login?role=candidate"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white hover:bg-[#F3EFEA] text-slate-800 px-6 py-3.5 text-sm font-semibold transition-all shadow-2xs active:scale-95"
                >
                  <GraduationCap className="w-4 h-4 text-[#80BA01]" />
                  <span>Candidate Portal</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
              </>
            )}
          </div>

          {/* Enterprise Tech Marquee / Stack Strip */}
          <div className="mt-16 pt-8 border-t border-[#E8E4DD]/70">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500 mb-5">
              Engineered on Enterprise-Grade AI & WebRTC Infrastructure
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs font-semibold text-stone-600 grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition-all">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#02A4EF]" />
                LiveKit WebRTC
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#80BA01]" />
                Groq Llama-3 70B
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#FFB900]" />
                Deepgram Voice STT
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#F25022]" />
                MediaPipe Proctoring
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-800" />
                Supabase & Prisma
              </span>
            </div>
          </div>
        </div>

        {/* 2. INTERACTIVE LIVE INTERVIEW MOCKUP (HERO VISUAL) */}
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 mt-14">
          <div className="relative rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-5 shadow-lg shadow-stone-200/50 dark:shadow-none">
            {/* Top Mock Window Bar */}
            <div className="flex items-center justify-between border-b border-[#E8E4DD] dark:border-slate-800 pb-3 mb-3 px-1 sm:px-2 gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div className="flex gap-1.5 shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F25022]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FFB900]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#80BA01]" />
                </div>
                <span className="text-[11px] sm:text-xs font-mono text-stone-500 dark:text-slate-400 ml-1 truncate">
                  grevya.interview/live-session-882
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 sm:px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  <span>WebRTC (18ms)</span>
                </span>
              </div>
            </div>

            {/* Video Canvas Split Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F4F1EA] dark:bg-[#111827] border border-[#E8E4DD] dark:border-slate-800/80 rounded-2xl p-3 sm:p-4 text-slate-800 dark:text-white">
              {/* Recruiter / Candidate Feed */}
              <div className="relative aspect-video rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-[#E5E0D8] dark:border-slate-800 flex flex-col justify-between p-3.5 shadow-2xs dark:shadow-none">
                <div className="flex justify-between items-start z-10">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-100/90 dark:bg-black/60 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-white border border-stone-200 dark:border-white/10 shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Alex Rivera (Candidate)</span>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Face Verified 99%</span>
                  </div>
                </div>

                {/* Simulated Candidate Video Canvas */}
                <div className="my-auto flex flex-col items-center justify-center">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-full bg-gradient-to-tr from-stone-100 via-stone-50 to-stone-200 dark:from-slate-700 dark:to-slate-800 border-2 border-emerald-500/80 flex items-center justify-center shadow-md dark:shadow-lg">
                      <span className="text-2xl font-bold text-slate-800 dark:text-slate-200">AR</span>
                    </div>
                    {/* Audio wave indicator */}
                    <div className="absolute -bottom-2 inset-x-0 flex justify-center gap-1">
                      <span className="h-3 w-1 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="h-5 w-1 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="h-2 w-1 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                      <span className="h-4 w-1 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-bounce" style={{ animationDelay: "75ms" }} />
                    </div>
                  </div>
                  <p className="mt-4 text-xs font-mono text-stone-500 dark:text-slate-400">Microphone: Realtek High Def (Active)</p>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-stone-500 dark:text-slate-400 z-10">
                  <span>Gaze: Centered</span>
                  <span>Audio Level: -14 dB</span>
                </div>
              </div>

              {/* Grevya AI Autonomous Interviewer Feed */}
              <div className="relative aspect-video rounded-xl overflow-hidden bg-gradient-to-b from-white to-[#F9F7F3] dark:from-slate-900 dark:to-black border border-[#E5E0D8] dark:border-slate-800 flex flex-col justify-between p-3.5 shadow-2xs dark:shadow-none">
                <div className="flex justify-between items-start z-10">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-100/90 dark:bg-black/60 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-white border border-stone-200 dark:border-white/10 shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-[#02A4EF] animate-pulse" />
                    <span>Grevya AI Interviewer</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#02A4EF] font-bold uppercase tracking-wider bg-[#02A4EF]/10 px-2 py-0.5 rounded-md border border-[#02A4EF]/30">
                    Groq Llama-3 70B
                  </span>
                </div>

                {/* AI Center Avatar & Wave */}
                <div className="my-auto flex flex-col items-center justify-center">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-2xl bg-white dark:bg-slate-900 border border-[#02A4EF]/40 flex items-center justify-center shadow-lg shadow-[#02A4EF]/10">
                      <img
                        src="/grevya-icon.svg"
                        alt="Grevya AI"
                        className="h-12 w-12 object-contain animate-pulse"
                      />
                    </div>
                    {/* Concentric sound rings */}
                    <div className="absolute inset-0 -m-2 rounded-2xl border border-[#02A4EF]/30 animate-ping opacity-40 pointer-events-none" />
                  </div>
                  <p className="mt-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Listening & Evaluating Technical Depth...
                  </p>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-stone-500 dark:text-slate-400 z-10">
                  <span>Latency: 120ms</span>
                  <span>Turn: Question 3 of 6</span>
                </div>
              </div>
            </div>

            {/* Bottom Live Transcript & AI Follow-Up Bar */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-[#E8E4DD] dark:border-slate-700/60 p-3 text-left">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    Live Speech Transcript
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </div>
                <p className="text-xs text-stone-800 dark:text-slate-200 leading-relaxed font-sans">
                  <strong className="text-slate-900 dark:text-white">Alex:</strong> &ldquo;To handle 50,000 requests per second with strict data consistency, we partitioned our Kafka events by tenant UUID and implemented an outbox pattern in PostgreSQL with idempotent consumers...&rdquo;
                </p>
              </div>

              <div className="rounded-xl bg-[#02A4EF]/5 dark:bg-[#02A4EF]/10 border border-[#02A4EF]/25 dark:border-[#02A4EF]/30 p-3 text-left">
                <div className="flex items-center gap-1.5 mb-1 text-[#02A4EF]">
                  <Sparkles className="h-3 w-3" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    Autonomous AI Follow-Up
                  </span>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-snug font-medium">
                  &ldquo;How did you resolve consumer rebalances during sudden network partitions without message loss?&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. GREVYA 4-COLOR SIGNATURE DIVIDER */}
      <GrevyaStripe />

      {/* 4. PLATFORM PILLARS (BENTO GRID) */}
      <section id="capabilities" className="scroll-mt-24 py-20 sm:py-28 bg-[#FAF9F6] dark:bg-[#0B0F17]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#02A4EF] mb-2">
              <Cpu className="h-3.5 w-3.5" />
              <span>Core Architecture</span>
            </div>
            <h2 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Built for real hiring workflows.
            </h2>
            <p className="mt-4 text-base sm:text-lg text-stone-600 dark:text-slate-300">
              Four unified accelerators designed to eliminate candidate drop-off,
              automate technical rigor, and deliver unbiased evaluation dossiers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Bento Card 1: WebRTC */}
            <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div>
                <div className="h-12 w-12 rounded-2xl bg-[#02A4EF]/10 flex items-center justify-center text-[#02A4EF] mb-6 group-hover:scale-105 transition-transform">
                  <Video className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Sub-Second WebRTC Video</h3>
                <p className="mt-2.5 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                  Ultra-low latency room infrastructure powered by LiveKit. Candidates join directly via frictionless browser link with zero downloads, crystal clear audio, and smart device switching.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-slate-400">
                <span>Adaptive Bitrate</span>
                <span className="text-[#02A4EF]">Desktop & Mobile</span>
              </div>
            </div>

            {/* Bento Card 2: AI Follow-ups */}
            <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div>
                <div className="h-12 w-12 rounded-2xl bg-[#80BA01]/15 flex items-center justify-center text-[#689901] dark:text-[#80BA01] mb-6 group-hover:scale-105 transition-transform">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Autonomous Follow-Ups</h3>
                <p className="mt-2.5 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                  Groq-accelerated Llama-3 70B listens to candidate responses in real time, validating claimed technical depth and asking adaptive, role-specific follow-ups that weed out rote answers.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-slate-400">
                <span>Groq LPU Acceleration</span>
                <span className="text-[#80BA01]">Context-Aware</span>
              </div>
            </div>

            {/* Bento Card 3: Proctoring Shield */}
            <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div>
                <div className="h-12 w-12 rounded-2xl bg-[#FFB900]/15 flex items-center justify-center text-amber-700 dark:text-amber-400 mb-6 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Continuous Proctoring Shield</h3>
                <p className="mt-2.5 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                  Client-side MediaPipe vision tracking verifies single-candidate presence, gaze alignment, and browser tab focus, ensuring interview credibility without intrusive background spyware.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-slate-400">
                <span>MediaPipe AI Guardrails</span>
                <span className="text-amber-700 dark:text-amber-400">Privacy-First</span>
              </div>
            </div>

            {/* Bento Card 4: Executive Scorecards (Span 2 cols on lg) */}
            <div className="lg:col-span-2 rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <div>
                  <div className="h-12 w-12 rounded-2xl bg-[#F25022]/10 flex items-center justify-center text-[#F25022] mb-6 group-hover:scale-105 transition-transform">
                    <FileBarChart className="h-6 w-6" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">Structured Decision Dossiers</h3>
                  <p className="mt-2.5 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                    Instantly generates quantitative evaluation rubrics across Problem Solving, Technical Breadth, System Design, and Communication with timestamped quote references.
                  </p>
                </div>
                {/* Visual scorecard mini preview */}
                <div className="rounded-2xl border border-[#E8E4DD] dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800/60 p-4 text-xs space-y-2.5 font-mono">
                  <div className="flex justify-between items-center pb-2 border-b border-[#E8E4DD] dark:border-slate-700">
                    <span className="font-bold text-slate-900 dark:text-white">Recommendation</span>
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-bold px-2 py-0.5 text-[10px]">
                      APPROVED · 88/100
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600 dark:text-slate-300">
                    <span>System Architecture</span>
                    <span className="font-bold text-slate-900 dark:text-white">92/100</span>
                  </div>
                  <div className="flex justify-between text-stone-600 dark:text-slate-300">
                    <span>Technical Rationale</span>
                    <span className="font-bold text-slate-900 dark:text-white">86/100</span>
                  </div>
                  <div className="flex justify-between text-stone-600 dark:text-slate-300">
                    <span>Communication Clarity</span>
                    <span className="font-bold text-slate-900 dark:text-white">89/100</span>
                  </div>
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-slate-400">
                <span>Objective Scoring</span>
                <span className="text-[#F25022]">Shareable PDF & Web URL</span>
              </div>
            </div>

            {/* Bento Card 5: Enterprise Guardrails */}
            <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group">
              <div>
                <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-slate-200 mb-6 group-hover:scale-105 transition-transform">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Enterprise Guardrails</h3>
                <p className="mt-2.5 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                  End-to-end WebRTC encryption, role-based recruiter access, compliant data retention policies, and transparent scoring that eliminates hiring bias.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-slate-400">
                <span>SOC-2 Ready</span>
                <span className="text-slate-800 dark:text-slate-200">Private Cloud Support</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 3-STEP RECRUITER PIPELINE */}
      <section className="py-20 sm:py-28 bg-white dark:bg-slate-900/50 border-y border-[#E8E4DD] dark:border-slate-800">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#02A4EF]">
              How Grevya Works
            </p>
            <h2 className="mt-2 font-sans text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Three steps. One path to production hiring.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="relative flex flex-col">
              <div className="font-mono text-3xl font-extrabold text-[#02A4EF] mb-4">
                01
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Define Role & Rubrics</h3>
              <p className="mt-2 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                Choose from verified role templates or add custom question rubrics with competencies, expectations, and target duration.
              </p>
            </div>

            {/* Step 2 */}
            <div className="relative flex flex-col">
              <div className="font-mono text-3xl font-extrabold text-[#80BA01] mb-4">
                02
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Send One-Click Link</h3>
              <p className="mt-2 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                Candidate joins instantly from browser on phone or laptop. AI interviewer facilitates the conversation with zero scheduling delay.
              </p>
            </div>

            {/* Step 3 */}
            <div className="relative flex flex-col">
              <div className="font-mono text-3xl font-extrabold text-[#FFB900] mb-4">
                03
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Review AI Decision Dossier</h3>
              <p className="mt-2 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                Access full transcript, proctoring telemetry, category scores, and objective hire recommendation in an executive report.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. ABOUT PARENT COMPANY & GREVYA MISSION */}
      <section id="about" className="scroll-mt-24 py-20 sm:py-28 bg-[#FAF9F6] dark:bg-[#0B0F17]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-14 shadow-sm">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#F3EFEA] dark:bg-slate-800 px-3.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-[#E5E0D8] dark:border-slate-700 mb-4">
                <Brand size="sm" subtitle="TECHNOLOGIES" />
              </div>
              <h2 className="font-sans text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Engineering transparent AI for the future of work.
              </h2>
              <p className="mt-5 text-base sm:text-lg text-stone-600 dark:text-slate-300 leading-relaxed">
                Grevya Technologies builds production-grade AI platforms that
                transform critical business workflows. Grevya AI Interviewer was
                engineered to eliminate recruiter burnout, eliminate scheduling friction,
                and give every candidate an unbiased, comprehensive opportunity to shine.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#E8E4DD] dark:border-slate-800">
                <div>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white font-sans">100%</p>
                  <p className="text-xs text-stone-500 dark:text-slate-400 font-medium mt-0.5">Objective Scoring</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white font-sans">&lt; 1 sec</p>
                  <p className="text-xs text-stone-500 dark:text-slate-400 font-medium mt-0.5">WebRTC Video Latency</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white font-sans">24 / 7</p>
                  <p className="text-xs text-stone-500 dark:text-slate-400 font-medium mt-0.5">Continuous Availability</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. HIGH-CONVERTING CTA BANNER (GREVYA SIGNATURE) */}
      <section className="py-12 sm:py-20 bg-[#FAF9F6] dark:bg-[#0B0F17]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl bg-white dark:bg-slate-950 p-10 sm:p-16 text-slate-900 dark:text-white overflow-hidden shadow-xl shadow-stone-200/50 dark:shadow-none border border-[#E5E0D8] dark:border-slate-800">
            {/* Top decorative stripe */}
            <div className="absolute top-0 inset-x-0">
              <GrevyaStripe />
            </div>

            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#02A4EF]/10 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-[#02A4EF] border border-[#02A4EF]/25 dark:border-white/10 mb-4">
                <Zap className="h-3.5 w-3.5" />
                <span>Transform Your Hiring Pipeline</span>
              </span>
              <h2 className="font-sans text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                Put AI into your candidate interviews this quarter.
              </h2>
              <p className="mt-4 text-base sm:text-lg text-stone-600 dark:text-slate-300 leading-relaxed">
                Start evaluating top talent without back-and-forth calendar coordination.
                Deploy custom question rubrics and receive objective evaluation dossiers.
              </p>

              <div className="mt-8 flex flex-wrap gap-4 items-center">
                <Link
                  href={user ? "/dashboard/new" : "/signup"}
                  className="inline-flex items-center gap-2 rounded-full bg-[#02A4EF] hover:bg-[#0188C8] text-white px-7 py-3.5 text-sm font-semibold transition-all shadow-md active:scale-95"
                >
                  <span>{user ? "Create Interview Now" : "Start Free Assessment"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="https://www.grevya.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 dark:border-slate-700 bg-stone-100 hover:bg-stone-200 dark:bg-slate-900/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 px-6 py-3.5 text-sm font-semibold transition-all shadow-2xs"
                >
                  <span>Visit Grevya.com</span>
                  <ExternalLink className="w-3.5 h-3.5 text-stone-500 dark:text-slate-400" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FOOTER WITH GREVYA LOCKUP */}
      <footer className="border-t border-[#E8E4DD] dark:border-slate-800 bg-white dark:bg-slate-900 py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center sm:items-start gap-1">
            <Brand size="md" subtitle="AI INTERVIEWER" />
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-1">
              Part of the Grevya Technologies AI & ML Platform Suite.
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs font-semibold text-stone-600 dark:text-slate-400">
            <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Platform
            </Link>
            <Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Dashboard
            </Link>
            <a
              href="https://www.grevya.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <span>grevya.com</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <p className="text-xs text-stone-400 dark:text-slate-500">
            © {new Date().getFullYear()} Grevya Technologies Private Limited.
          </p>
        </div>
      </footer>
    </main>
  );
}
