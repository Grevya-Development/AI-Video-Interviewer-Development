"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "@/components/Brand";
import { createClient } from "@/lib/supabase/client";
import { ProfileEditModal } from "@/components/ProfileEditModal";
import { GrevyaStripe } from "@/components/GrevyaStripe";
import {
  User,
  UserCog,
  Menu,
  X,
  LayoutDashboard,
  PlusCircle,
  LogOut,
  LogIn,
  Video,
  ShieldCheck,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface NavbarProps {
  user: {
    email: string;
    name?: string | null;
    avatarUrl?: string | null;
    role?: "HR" | "CANDIDATE";
  } | null;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Local user data state to allow instant optimistic updates when editing profile
  const [userData, setUserData] = useState(user);
  useEffect(() => {
    setUserData(user);
  }, [user]);

  // Scroll detection: sticky full-width at top-0 vs floating stadium pill on scroll
  const [isScrolled, setIsScrolled] = useState(false);

  // State management
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // References for click-outside detection
  const profileRef = useRef<HTMLDivElement>(null);

  // Instant sign out: clears session both in Supabase client and server cookies
  const handleSignOut = async () => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/auth/signout", { method: "POST" });
    } catch { }
    window.location.href = "/login";
  };

  // Detect window scroll position to dynamically adapt navbar styling
  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY || document.documentElement.scrollTop || 0;
      setIsScrolled(scrollPos > 15);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdowns on route changes
  useEffect(() => {
    setIsProfileOpen(false);
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Close dropdowns on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProfileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Meeting page check: candidate /join/... and HR /interview/[id] (except /evaluate)
  const isMeetingPage = Boolean(
    pathname?.startsWith("/join") ||
    (pathname?.startsWith("/interview/") && !pathname?.includes("/evaluate"))
  );

  const isCandidate = userData?.role === "CANDIDATE";

  // Navigation items:
  // For Candidate: Candidate Portal, Hardware Check
  // For HR: Dashboard, New Interview
  // For Guests: Home, Features, About
  const navItems = userData
    ? isCandidate
      ? [
          { label: "Candidate Portal", href: "/candidate/dashboard" },
          { label: "Hardware Check", href: "/candidate/dashboard#device-check" },
        ]
      : [
          { label: "Dashboard", href: "/dashboard" },
          { label: "New", href: "/dashboard/new" },
        ]
    : [
        { label: "Home", href: "/" },
        { label: "Features", href: "/#capabilities" },
        { label: "About", href: "/#about" },
      ];

  // Active hash state to track in-page section anchors
  const [activeHash, setActiveHash] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setActiveHash(window.location.hash || "");
    }

    const handleHashChange = () => {
      setActiveHash(window.location.hash || "");
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [pathname]);

  // Scroll spy to dynamically update active section on landing and candidate dashboard
  useEffect(() => {
    if (pathname !== "/" && pathname !== "/candidate/dashboard") {
      return;
    }

    const handleScrollSpy = () => {
      const scrollPos = window.scrollY || document.documentElement.scrollTop || 0;

      if (pathname === "/") {
        // Near top of landing page: Home is active
        if (scrollPos < 180) {
          setActiveHash("");
          return;
        }

        const aboutEl = document.getElementById("about");
        const capEl = document.getElementById("capabilities");

        if (aboutEl) {
          const rect = aboutEl.getBoundingClientRect();
          if (rect.top <= 260 && rect.bottom >= 140) {
            setActiveHash("#about");
            return;
          }
        }

        if (capEl) {
          const rect = capEl.getBoundingClientRect();
          if (rect.top <= 260 && rect.bottom >= 140) {
            setActiveHash("#capabilities");
            return;
          }
        }
      } else if (pathname === "/candidate/dashboard") {
        if (scrollPos < 180) {
          setActiveHash("");
          return;
        }

        const deviceEl = document.getElementById("device-check");
        if (deviceEl) {
          const rect = deviceEl.getBoundingClientRect();
          if (rect.top <= 260 && rect.bottom >= 140) {
            setActiveHash("#device-check");
            return;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScrollSpy, { passive: true });
    handleScrollSpy();
    return () => window.removeEventListener("scroll", handleScrollSpy);
  }, [pathname]);

  const isItemActive = (href: string) => {
    const [itemPath, itemHash] = href.split("#");
    const targetHash = itemHash ? `#${itemHash}` : "";

    // If item link has a hash (e.g. /#capabilities, /#about, /candidate/dashboard#device-check)
    if (targetHash) {
      return pathname === itemPath && activeHash === targetHash;
    }

    // If item link has NO hash
    if (pathname === itemPath) {
      if (activeHash) {
        const hasOtherMatchingHashItem = navItems.some((n) => {
          const [, h] = n.href.split("#");
          return h && `#${h}` === activeHash;
        });
        if (hasOtherMatchingHashItem) return false;
      }
      return true;
    }

    // For nested paths (e.g. /dashboard vs /dashboard/new)
    if (itemPath !== "/" && pathname.startsWith(itemPath)) {
      const hasExactMatch = navItems.some((n) => n.href === pathname);
      if (hasExactMatch) {
        return href === pathname;
      }
      return true;
    }

    return false;
  };

  const brandDestination = userData
    ? isCandidate
      ? "/candidate/dashboard"
      : "/dashboard"
    : "/";

  return (
    <>
      {/* Header Container:
          - In meeting page: fixed at top, flat full-width, clean bottom border, NO popout
          - On regular pages: flush at top-0, floating stadium capsule popping out on scroll
      */}
      <header
        className={`sticky top-0 z-[100] w-full shrink-0 no-print transition-[background-color,border-color,padding] duration-300 ${
          isMeetingPage
            ? "h-14 bg-[#FAF9F6] dark:bg-[#0B0F17] backdrop-blur-md border-b border-[#E8E4DD] dark:border-slate-800 pointer-events-auto"
            : isScrolled
            ? "pointer-events-none pt-2 sm:pt-3 bg-transparent border-transparent"
            : "pointer-events-auto bg-[#FAF9F6] dark:bg-[#0B0F17] backdrop-blur-md border-b border-[#E8E4DD] dark:border-slate-800 shadow-none"
        }`}
      >
        <div
          className={
            isMeetingPage
              ? "w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 pointer-events-auto"
              : `mx-auto pointer-events-auto transition-all duration-300 ease-out ${
                  isScrolled
                    ? "w-[94%] sm:w-[90%] max-w-6xl rounded-[32px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-[#E8E4DD] dark:border-slate-800 shadow-[0_16px_40px_-8px_rgba(15,23,42,0.1),0_4px_12px_rgba(15,23,42,0.04)] px-5 sm:px-8 py-2.5 sm:py-3"
                    : "w-full max-w-full rounded-none bg-transparent shadow-none px-6 sm:px-10 lg:px-12 py-3 sm:py-3.5"
                }`
          }
        >
          <div className="w-full flex items-center justify-between gap-4">
            {/* 1. Left: Brand Logo Lockup */}
            <Link
              href={brandDestination}
              className="group flex items-center gap-2 hover:opacity-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-xl shrink-0"
            >
              <Brand size={isMeetingPage ? "sm" : "md"} subtitle="AI INTERVIEWER" />
            </Link>

            {/* 2. Middle: Navigation Links (Desktop) or Meeting Status */}
            {isMeetingPage ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 px-2.5 sm:px-3 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live Meeting</span>
                </span>
                <span className="hidden md:inline-block text-xs font-mono text-stone-400 dark:text-slate-500">
                  WebRTC Protected
                </span>
              </div>
            ) : (
              <nav className="hidden md:flex items-center gap-8 lg:gap-11 text-[14px]">
                {navItems.map((item) => {
                  const isActive = isItemActive(item.href);

                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => {
                        const [, hash] = item.href.split("#");
                        setActiveHash(hash ? `#${hash}` : "");
                      }}
                      className={`relative py-1 font-medium transition-colors hover:text-slate-900 dark:hover:text-white ${isActive
                        ? "font-semibold text-slate-900 dark:text-white"
                        : "text-slate-600 dark:text-slate-300"
                        }`}
                    >
                      {item.label}
                      {/* Active Underline Indicator matching brand blue theme (#02A4EF) */}
                      {isActive && (
                        <span
                          className="absolute -bottom-1.5 inset-x-0 h-[2.5px] bg-[#02A4EF] rounded-full shadow-xs shadow-[#02A4EF]/50 transition-all duration-300"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>
            )}

            {/* 3. Right: Action Controls */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Sun & Moon Theme Switch */}
              <ThemeToggle />

              {/* User Profile (when logged in) or Sign In (when logged out) */}
              {userData ? (
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(!isProfileOpen);
                    }}
                    className={`p-1 sm:p-1.5 rounded-full text-slate-700 dark:text-slate-200 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-200 ${
                      !isMeetingPage && isScrolled ? "hover:bg-slate-100/90 dark:hover:bg-slate-800" : "hover:bg-slate-200/60 dark:hover:bg-slate-800/80"
                    } ${isProfileOpen ? (!isMeetingPage && isScrolled ? "bg-slate-100/90 dark:bg-slate-800" : "bg-slate-200/60 dark:bg-slate-800/80") : ""}`}
                    aria-label="User Account"
                    title={userData.name ? `${userData.name} (${userData.email}) - Click to open menu` : userData.email}
                  >
                    {userData.avatarUrl ? (
                      <img
                        src={userData.avatarUrl}
                        alt={userData.name || userData.email}
                        className="h-6 w-6 sm:h-7 sm:w-7 rounded-full object-cover ring-1 ring-slate-300 shadow-2xs"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <User className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                    )}
                  </button>

                  {/* Profile Dropdown */}
                  {isProfileOpen && (
                    <div className="absolute right-0 mt-3 w-64 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-[110] animate-in fade-in slide-in-from-top-2 duration-150">
                      {/* Clickable Header card to open Edit Profile */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(false);
                          setIsProfileModalOpen(true);
                        }}
                        className="w-full text-left flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                        title="Click to edit profile"
                      >
                        <div className="relative shrink-0">
                          {userData.avatarUrl ? (
                            <img
                              src={userData.avatarUrl}
                              alt={userData.name || userData.email}
                              className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 flex items-center justify-center font-bold text-sm">
                              {userData.email.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 p-0.5 rounded-full shadow-2xs text-slate-400 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                            <UserCog className="h-3 w-3" />
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            {userData.name && (
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {userData.name}
                              </p>
                            )}
                            <span className="text-[10px] text-brand-600 dark:text-brand-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                              Edit
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={userData.email}>
                            {userData.email}
                          </p>
                          <div className="mt-1">
                            {isCandidate ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5E8A00] bg-[#80BA01]/15 border border-[#80BA01]/30 px-2 py-0.5 rounded-full">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#80BA01]" />
                                Candidate
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0178B4] dark:text-[#38BDF8] bg-[#02A4EF]/15 border border-[#02A4EF]/30 px-2 py-0.5 rounded-full">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#02A4EF]" />
                                Recruiter
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileOpen(false);
                            setIsProfileModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors text-left"
                        >
                          <UserCog className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                          Edit Profile
                        </button>
                        {isCandidate ? (
                          <>
                            <Link
                              href="/candidate/dashboard"
                              onClick={() => setIsProfileOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              <Video className="h-3.5 w-3.5 text-[#80BA01]" />
                              <span>Candidate Portal</span>
                            </Link>
                            <Link
                              href="/candidate/dashboard#device-check"
                              onClick={() => setIsProfileOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Hardware Check</span>
                            </Link>
                          </>
                        ) : (
                          <>
                            <Link
                              href="/dashboard"
                              onClick={() => setIsProfileOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              <LayoutDashboard className="h-3.5 w-3.5 text-[#02A4EF]" />
                              <span>Recruiter Dashboard</span>
                            </Link>
                            <Link
                              href="/dashboard/new"
                              onClick={() => setIsProfileOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                              <PlusCircle className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
                              <span>New</span>
                            </Link>
                          </>
                        )}
                      </div>

                      {/* Theme Toggle option inside profile menu */}
                      <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Theme</span>
                        <ThemeToggle />
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800 pt-1">
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors text-left"
                        >
                          <LogOut className="h-3.5 w-3.5 text-red-500" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : isMeetingPage ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 px-3 py-1 rounded-full shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#02A4EF]" />
                  <span>Candidate Session</span>
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login?role=candidate"
                    className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-3.5 py-1.5 border border-[#E5E0D8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-stone-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all shadow-2xs"
                  >
                    <span>Candidate Portal</span>
                  </Link>
                  <Link
                    href="/login?role=hr"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold rounded-full px-3.5 sm:px-4 py-1.5 bg-slate-900 dark:bg-[#02A4EF] hover:bg-black dark:hover:bg-[#0188C8] text-white transition-all shadow-xs active:scale-95 focus:outline-none focus:ring-2 focus:ring-slate-400"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span><span className="hidden sm:inline">Recruiter </span>Sign In</span>
                  </Link>
                </div>
              )}

              {/* Mobile Hamburger Menu Button (hidden on meeting pages) */}
              {!isMeetingPage && (
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="md:hidden p-1.5 rounded-full text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
                  aria-label="Toggle navigation menu"
                >
                  {isMobileMenuOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Menu Card (hidden on meeting pages) */}
        {isMobileMenuOpen && !isMeetingPage && (
          <div
            className={`md:hidden mx-auto mt-2 rounded-2xl shadow-xl p-4 pointer-events-auto z-[110] animate-in fade-in slide-in-from-top-2 duration-150 ${
              isScrolled
                ? "max-w-6xl w-[94%] sm:w-[90%] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-[#E8E4DD] dark:border-slate-800"
                : "max-w-7xl mx-4 bg-[#FAF9F6]/95 dark:bg-[#0B0F17]/95 backdrop-blur-xl border border-[#E8E4DD] dark:border-slate-800"
            }`}
          >
            <nav className="flex flex-col gap-2">
              {/* Theme toggle row in mobile drawer */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-100/80 dark:bg-slate-800/80 mb-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Theme</span>
                <ThemeToggle showLabels />
              </div>

              {navItems.map((item) => {
                const isActive = isItemActive(item.href);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => {
                      const [, hash] = item.href.split("#");
                      setActiveHash(hash ? `#${hash}` : "");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#02A4EF]/10 text-[#0178B4] dark:text-[#38BDF8] font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#02A4EF]" />
                    )}
                  </Link>
                );
              })}
              <div className="border-t border-slate-200 dark:border-slate-800 my-2 pt-2">
                {userData ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 border-b border-slate-200/60 mb-2 hover:bg-slate-300/40 rounded-lg transition-colors"
                      title="Click to edit profile"
                    >
                      {userData.avatarUrl ? (
                        <img
                          src={userData.avatarUrl}
                          alt={userData.name || userData.email}
                          className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-300 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {userData.email.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        {userData.name && (
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {userData.name}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 truncate" title={userData.email}>
                          {userData.email}
                        </p>
                        <div className="mt-1">
                          {isCandidate ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#5E8A00] bg-[#80BA01]/15 border border-[#80BA01]/30 px-1.5 py-0.5 rounded-full">
                              <span className="h-1 w-1 rounded-full bg-[#80BA01]" />
                              Candidate
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#0178B4] bg-[#02A4EF]/15 border border-[#02A4EF]/30 px-1.5 py-0.5 rounded-full">
                              <span className="h-1 w-1 rounded-full bg-[#02A4EF]" />
                              Recruiter
                            </span>
                          )}
                        </div>
                      </div>
                      <UserCog className="h-4 w-4 text-brand-600 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors text-left"
                    >
                      <UserCog className="h-4 w-4 text-brand-600" />
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors text-left"
                    >
                      <LogOut className="h-4 w-4 text-red-500" />
                      Sign out
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2 pt-1">
                    <Link
                      href="/login?role=candidate"
                      className="w-full text-center py-2 px-3 text-xs font-semibold text-slate-800 hover:bg-stone-100 rounded-xl border border-stone-200"
                    >
                      Candidate Access Portal
                    </Link>
                    <Link
                      href="/login?role=hr"
                      className="w-full text-center py-2 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-black rounded-xl shadow-xs"
                    >
                      Recruiter Sign In
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Profile Edit Modal */}
      {userData && (
        <ProfileEditModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          currentUser={userData}
          onProfileUpdated={(updated) => {
            setUserData((prev) =>
              prev
                ? {
                    ...prev,
                    name: updated.name,
                    avatarUrl: updated.avatarUrl,
                  }
                : null
            );
          }}
        />
      )}
    </>
  );
}
