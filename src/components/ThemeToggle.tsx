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

  const iconButton = (
    <button
      type="button"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className="p-2 rounded-full border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 transition-all duration-200 shadow-2xs hover:shadow-xs active:scale-90 focus:outline-none focus:ring-2 focus:ring-[#02A4EF]/50 flex items-center justify-center cursor-pointer shrink-0"
      title={isDark ? "Switch to Light mode" : "Switch to Dark mode"}
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-[#02A4EF] transition-transform duration-300 hover:rotate-12" />
      ) : (
        <Sun className="h-4 w-4 text-amber-500 transition-transform duration-300 hover:rotate-45" />
      )}
    </button>
  );

  if (showLabels) {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <span className="text-xs font-medium text-stone-600 dark:text-slate-400 select-none">
          {isDark ? "Dark" : "Light"}
        </span>
        {iconButton}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center ${className}`}>
      {iconButton}
    </div>
  );
}
