"use client";

import React, { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

interface ThemeToggleProps {
  className?: string;
  showLabels?: boolean;
}

export function ThemeToggle({ className = "", showLabels = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  // Sync state on mount with DOM and localStorage (defaulting to light mode)
  useEffect(() => {
    setMounted(true);
    let currentTheme: "light" | "dark" = "light";
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "dark") {
        currentTheme = "dark";
      } else if (saved === "light") {
        currentTheme = "light";
      } else {
        // Default to light mode unless document explicitly has dark class
        currentTheme = document.documentElement.classList.contains("dark") ? "dark" : "light";
      }
    } catch {
      currentTheme = "light";
    }

    setTheme(currentTheme);
    if (currentTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Listen to changes from other tabs or other mounted toggles
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "theme" && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
        if (e.newValue === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
    };

    const handleThemeChange = (e: Event) => {
      const customEvent = e as CustomEvent<"light" | "dark">;
      const next = customEvent.detail || (document.documentElement.classList.contains("dark") ? "dark" : "light");
      setTheme(next);
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("grevya-theme-change", handleThemeChange);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("grevya-theme-change", handleThemeChange);
    };
  }, []);

  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    // Toggle based on current state directly from DOM class
    const isCurrentlyDark = document.documentElement.classList.contains("dark");
    const nextTheme: "light" | "dark" = isCurrentlyDark ? "light" : "dark";

    if (nextTheme === "dark") {
      document.documentElement.classList.add("dark");
      try {
        localStorage.setItem("theme", "dark");
      } catch {}
    } else {
      document.documentElement.classList.remove("dark");
      try {
        localStorage.setItem("theme", "light");
      } catch {}
    }

    setTheme(nextTheme);

    // Notify other toggle instances immediately
    window.dispatchEvent(new CustomEvent("grevya-theme-change", { detail: nextTheme }));
  };

  const isDark = mounted ? theme === "dark" : false;

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      {showLabels && (
        <span className="text-xs font-medium text-stone-600 dark:text-slate-400 select-none">
          {isDark ? "Dark" : "Light"}
        </span>
      )}

      {/* Sun & Moon Dual Pill Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        onClick={toggleTheme}
        className={`group relative inline-flex h-8 w-16 items-center rounded-full p-1 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#02A4EF] select-none shrink-0 cursor-pointer ${
          isDark
            ? "bg-[#111827] border border-slate-700/80 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]"
            : "bg-[#ECE8E1] border border-[#DDD7CD] shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.08)]"
        }`}
        title={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
      >
        {/* Track Icons: Sun on left, Moon on right */}
        <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none">
          <Sun
            className={`h-3.5 w-3.5 transition-all duration-300 ${
              isDark
                ? "text-slate-500 opacity-40 scale-75"
                : "text-amber-500 opacity-90 scale-100"
            }`}
          />
          <Moon
            className={`h-3.5 w-3.5 transition-all duration-300 ${
              isDark
                ? "text-sky-400 opacity-90 scale-100"
                : "text-stone-400 opacity-40 scale-75"
            }`}
          />
        </div>

        {/* Sliding Indicator Knob */}
        <span
          className={`pointer-events-none relative flex h-6 w-6 items-center justify-center rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] transform shadow-sm ${
            isDark
              ? "translate-x-8 bg-slate-900 border border-slate-700 shadow-[0_2px_8px_rgba(2,164,239,0.3)] text-sky-400"
              : "translate-x-0 bg-white border border-[#DDD7CD] shadow-[0_2px_6px_rgba(0,0,0,0.12)] text-amber-500"
          }`}
        >
          {isDark ? (
            <Moon className="h-3.5 w-3.5 fill-sky-400/20 stroke-[2.2] animate-in spin-in-12 duration-200" />
          ) : (
            <Sun className="h-3.5 w-3.5 fill-amber-400/30 stroke-[2.2] animate-in spin-in-12 duration-200" />
          )}
        </span>
      </button>
    </div>
  );
}
