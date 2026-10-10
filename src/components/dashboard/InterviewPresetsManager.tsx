"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  ArrowUpRight,
  Trash2,
  BookmarkPlus,
  Sliders,
  Clock,
  HelpCircle,
  X,
  Sparkles,
  Loader2,
  Copy,
  Layers,
} from "lucide-react";

export interface InterviewPreset {
  id: string;
  title: string;
  category: string;
  description: string;
  durationMinutes?: number | null;
  questions?: string[];
  createdAt: number;
}

const STORAGE_KEY = "grevya_interview_presets";

const CATEGORY_STYLES: Record<string, { badge: string; text: string }> = {
  Engineering: {
    badge: "bg-sky-500/10 dark:bg-sky-500/20 border-sky-400/30 dark:border-sky-500/40 text-sky-700 dark:text-sky-300",
    text: "text-sky-700 dark:text-sky-300",
  },
  "AI & ML": {
    badge: "bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-400/30 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  Product: {
    badge: "bg-amber-500/10 dark:bg-amber-500/20 border-amber-400/30 dark:border-amber-500/40 text-amber-700 dark:text-amber-300",
    text: "text-amber-700 dark:text-amber-300",
  },
  Design: {
    badge: "bg-rose-500/10 dark:bg-rose-500/20 border-rose-400/30 dark:border-rose-500/40 text-rose-700 dark:text-rose-300",
    text: "text-rose-700 dark:text-rose-300",
  },
  Leadership: {
    badge: "bg-purple-500/10 dark:bg-purple-500/20 border-purple-400/30 dark:border-purple-500/40 text-purple-700 dark:text-purple-300",
    text: "text-purple-700 dark:text-purple-300",
  },
  Sales: {
    badge: "bg-indigo-500/10 dark:bg-indigo-500/20 border-indigo-400/30 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300",
    text: "text-indigo-700 dark:text-indigo-300",
  },
  Marketing: {
    badge: "bg-teal-500/10 dark:bg-teal-500/20 border-teal-400/30 dark:border-teal-500/40 text-teal-700 dark:text-teal-300",
    text: "text-teal-700 dark:text-teal-300",
  },
  Finance: {
    badge: "bg-orange-500/10 dark:bg-orange-500/20 border-orange-400/30 dark:border-orange-500/40 text-orange-700 dark:text-orange-300",
    text: "text-orange-700 dark:text-orange-300",
  },
  Other: {
    badge: "bg-fuchsia-500/10 dark:bg-fuchsia-500/20 border-fuchsia-400/30 dark:border-fuchsia-500/40 text-fuchsia-700 dark:text-fuchsia-300",
    text: "text-fuchsia-700 dark:text-fuchsia-300",
  },
};

const DYNAMIC_PALETTES = [
  "bg-sky-500/10 dark:bg-sky-500/20 border-sky-400/30 dark:border-sky-500/40 text-sky-700 dark:text-sky-300",
  "bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-400/30 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  "bg-amber-500/10 dark:bg-amber-500/20 border-amber-400/30 dark:border-amber-500/40 text-amber-700 dark:text-amber-300",
  "bg-rose-500/10 dark:bg-rose-500/20 border-rose-400/30 dark:border-rose-500/40 text-rose-700 dark:text-rose-300",
  "bg-purple-500/10 dark:bg-purple-500/20 border-purple-400/30 dark:border-purple-500/40 text-purple-700 dark:text-purple-300",
  "bg-indigo-500/10 dark:bg-indigo-500/20 border-indigo-400/30 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300",
  "bg-teal-500/10 dark:bg-teal-500/20 border-teal-400/30 dark:border-teal-500/40 text-teal-700 dark:text-teal-300",
  "bg-orange-500/10 dark:bg-orange-500/20 border-orange-400/30 dark:border-orange-500/40 text-orange-700 dark:text-orange-300",
  "bg-fuchsia-500/10 dark:bg-fuchsia-500/20 border-fuchsia-400/30 dark:border-fuchsia-500/40 text-fuchsia-700 dark:text-fuchsia-300",
];

function getCategoryBadgeStyle(category?: string | null): string {
  if (!category) return CATEGORY_STYLES.Other.badge;
  const trimmed = category.trim();
  const match = Object.keys(CATEGORY_STYLES).find(
    (k) => k.toLowerCase() === trimmed.toLowerCase()
  );
  if (match) return CATEGORY_STYLES[match].badge;

  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = (hash << 5) - hash + trimmed.charCodeAt(i);
  }
  return DYNAMIC_PALETTES[Math.abs(hash) % DYNAMIC_PALETTES.length];
}

export function InterviewPresetsManager() {
  const router = useRouter();
  // By default, start with ZERO presets
  const [presets, setPresets] = useState<InterviewPreset[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Form states for new preset
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Engineering");
  const [duration, setDuration] = useState<string>("45");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<string[]>([""]);
  const [generating, setGenerating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load presets from localStorage on mount (defaults to [] if empty)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setPresets(parsed);
        }
      }
    } catch {
      // Ignore parse errors, default remains empty []
    } finally {
      setLoaded(true);
    }
  }, []);

  // Save presets to localStorage
  const savePresetsToStorage = (updated: InterviewPreset[]) => {
    setPresets(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // storage unavailable or full
    }
  };

  const handleOpenModal = () => {
    setTitle("");
    setCategory("Engineering");
    setDuration("45");
    setDescription("");
    setQuestions([""]);
    setFormError(null);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [...prev, ""]);
  };

  const handleUpdateQuestion = (index: number, val: string) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? val : q)));
  };

  const handleRemoveQuestion = (index: number) => {
    setQuestions((prev) => (prev.length <= 1 ? [""] : prev.filter((_, i) => i !== index)));
  };

  const handleGenerateQuestions = async () => {
    setFormError(null);
    if (!title.trim() || !description.trim()) {
      setFormError("Please enter a role title and description to generate questions.");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: title.trim(),
          jobDescription: description.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error ?? "Could not generate questions");
      }
      const generated = data.questions ?? [];
      setQuestions((prev) => {
        const manual = prev.map((q) => q.trim()).filter(Boolean);
        return [...manual, ...generated];
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to generate questions");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreatePreset = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Role title is required.");
      return;
    }
    if (!description.trim()) {
      setFormError("Job description / rubric details are required.");
      return;
    }

    const cleanedQuestions = questions.map((q) => q.trim()).filter(Boolean);

    const newPreset: InterviewPreset = {
      id: "preset_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: title.trim(),
      category: category.trim() || "Other",
      description: description.trim(),
      durationMinutes: duration ? parseInt(duration, 10) : null,
      questions: cleanedQuestions,
      createdAt: Date.now(),
    };

    const updated = [newPreset, ...presets];
    savePresetsToStorage(updated);
    setShowModal(false);
  };

  const handleDeletePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const updated = presets.filter((p) => p.id !== id);
    savePresetsToStorage(updated);
  };

  const handleUsePreset = (preset: InterviewPreset) => {
    const params = new URLSearchParams();
    params.set("title", preset.title);
    params.set("desc", preset.description);
    if (preset.durationMinutes) {
      params.set("duration", preset.durationMinutes.toString());
    }
    if (preset.questions && preset.questions.length > 0) {
      params.set("questions", preset.questions.join("|||"));
    }
    router.push(`/dashboard/new?${params.toString()}`);
  };

  // Don't render with flash of wrong state while hydrating
  if (!loaded) {
    return (
      <div className="mt-14 pt-8 border-t border-[#E8E4DD]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Interview Presets</h2>
            <p className="text-xs text-stone-500">
              Reusable competency rubrics and interview templates.
            </p>
          </div>
        </div>
        <div className="h-32 rounded-2xl border border-dashed border-[#E5E0D8] bg-white/40 flex items-center justify-center">
          <Loader2 className="h-4 w-4 animate-spin text-stone-400" />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-10 sm:mt-14 pt-6 sm:pt-8 border-t border-[#E8E4DD] dark:border-slate-800">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 sm:mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Interview Presets</h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-300 border border-stone-200 dark:border-slate-700">
              {presets.length} {presets.length === 1 ? "preset" : "presets"}
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
            Pre-configured role templates and competency rubrics for rapid candidate screening.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white px-4 py-2 text-xs font-semibold shadow-xs transition-all active:scale-95 w-full sm:w-auto"
        >
          <Plus className="h-3.5 w-3.5 text-[#02A4EF] dark:text-white" />
          <span>Add Preset</span>
        </button>
      </div>

      {/* Preset List: 0 presets by default with clean empty state */}
      {presets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#DDD7CD] dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-6 sm:p-10 text-center shadow-2xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#02A4EF]/10 dark:bg-[#02A4EF]/20 flex items-center justify-center text-[#02A4EF] mb-3">
            <BookmarkPlus className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Presets Configured</h3>
          <p className="mt-1 text-xs text-stone-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            You currently have zero saved templates. Create your first preset to store standard job descriptions, duration defaults, and interview questions for one-click setup.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-5 py-2 text-xs font-semibold shadow-2xs transition-all active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 text-[#02A4EF]" />
              <span>Create Your First Preset</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {presets.map((preset) => {
            return (
              <div
                key={preset.id}
                className="group rounded-2xl border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-2xs hover:shadow-md hover:border-[#02A4EF]/50 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span
                      className={`inline-flex items-center justify-center h-5 px-2.5 rounded-full text-[10px] font-bold uppercase tracking-wide leading-none border shadow-2xs select-none ${getCategoryBadgeStyle(
                        preset.category
                      )}`}
                    >
                      {preset.category}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handleDeletePreset(preset.id, e)}
                      className="p-1 rounded-lg text-stone-300 dark:text-slate-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Delete preset"
                      aria-label="Delete preset"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#02A4EF] transition-colors line-clamp-1">
                    {preset.title}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {preset.description}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-[11px] text-stone-400 dark:text-slate-500">
                    {preset.durationMinutes && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>{preset.durationMinutes}m</span>
                      </span>
                    )}
                    {preset.questions && preset.questions.length > 0 && (
                      <span className="flex items-center gap-1">
                        <HelpCircle className="h-3 w-3" />
                        <span>{preset.questions.length} Qs</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUsePreset(preset)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white group-hover:text-[#02A4EF] transition-colors"
                  >
                    <span>Use preset</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Preset Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
          <div className="relative w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#E5E0D8] dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-900 p-5 sm:p-7 shadow-2xl my-0 sm:my-8 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#E8E4DD] dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Interview Preset
                </h3>
                <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                  Save a reusable interview blueprint to quickly start candidate sessions.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-full p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 hover:bg-stone-200/50 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreatePreset} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 font-medium">
                  {formError}
                </div>
              )}

              {/* Title & Category Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role / Job Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Senior Full-Stack Engineer"
                    className="w-full rounded-xl border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/30 focus:border-[#02A4EF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/30 focus:border-[#02A4EF]"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Product">Product</option>
                    <option value="Design">Design</option>
                    <option value="Leadership">Leadership</option>
                    <option value="Sales">Sales</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Finance">Finance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Duration & Description */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="180"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="45"
                    className="w-full rounded-xl border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/30 focus:border-[#02A4EF]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role Description & Rubric <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Core competencies, tech stack requirements, evaluation focus..."
                    className="w-full rounded-xl border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/30 focus:border-[#02A4EF] resize-y"
                  />
                </div>
              </div>

              {/* Questions Section */}
              <div className="pt-2 border-t border-[#E8E4DD] dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Template Questions (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateQuestions}
                    disabled={generating}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#02A4EF] hover:underline disabled:opacity-50"
                  >
                    {generating ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    <span>{generating ? "Generating..." : "Generate with AI"}</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {questions.map((q, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-stone-400 dark:text-slate-500 w-4 select-none">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={q}
                        onChange={(e) => handleUpdateQuestion(idx, e.target.value)}
                        placeholder={`Question ${idx + 1}...`}
                        className="flex-1 rounded-xl border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/30 focus:border-[#02A4EF]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(idx)}
                        className="p-1.5 text-stone-300 dark:text-slate-600 hover:text-red-500 rounded-lg transition-colors"
                        title="Remove question"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="mt-2 text-[11px] font-semibold text-stone-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add another question</span>
                </button>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#E8E4DD] dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="rounded-full border border-[#D5D0C7] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-stone-700 dark:text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-slate-900 hover:bg-black dark:bg-[#02A4EF] dark:hover:bg-[#0188C8] text-white px-5 py-2 text-xs font-semibold shadow-xs transition-all active:scale-95"
                >
                  Save Preset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
