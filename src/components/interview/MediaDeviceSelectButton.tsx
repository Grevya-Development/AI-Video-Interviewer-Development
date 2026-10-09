"use client";

import { useEffect, useRef, useState } from "react";
import { useMediaDeviceSelect } from "@livekit/components-react";
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  ChevronUp,
  Check,
  Loader2,
  X,
} from "lucide-react";

interface MediaDeviceSelectButtonProps {
  kind: "audioinput" | "videoinput";
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

export function MediaDeviceSelectButton({
  kind,
  enabled,
  onToggle,
  disabled = false,
}: MediaDeviceSelectButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [fallbackDevices, setFallbackDevices] = useState<MediaDeviceInfo[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const { devices, activeDeviceId, setActiveMediaDevice } = useMediaDeviceSelect({
    kind,
    requestPermissions: true,
  });

  // Fallback device enumeration in case LiveKit's observer has a delay
  useEffect(() => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    if (devices.length > 0) return;

    navigator.mediaDevices
      .enumerateDevices()
      .then((all) => {
        const filtered = all.filter((d) => d.kind === kind);
        if (filtered.length > 0) {
          setFallbackDevices(filtered);
        }
      })
      .catch(() => {});
  }, [devices.length, kind]);

  const displayDevices = devices.length > 0 ? devices : fallbackDevices;

  // Close dropdown on click outside or Escape key
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectDevice = async (deviceId: string) => {
    if (switchingId) return;
    try {
      setSwitchingId(deviceId);
      await setActiveMediaDevice(deviceId, { exact: true });
    } catch (err) {
      console.error(`Failed to switch ${kind} to ${deviceId}:`, err);
    } finally {
      setSwitchingId(null);
      setIsOpen(false);
    }
  };

  const isAudio = kind === "audioinput";
  const mainTitle = isAudio
    ? enabled
      ? "Turn off microphone"
      : "Turn on microphone"
    : enabled
      ? "Turn off camera"
      : "Turn on camera";
  const chevronTitle = isAudio
    ? "Select microphone input device"
    : "Select camera input device";

  const isDeviceActive = (device: MediaDeviceInfo, index: number) => {
    if (activeDeviceId) {
      if (device.deviceId === activeDeviceId) return true;
      if (activeDeviceId === "default") {
        const hasDefaultId = displayDevices.some((d) => d.deviceId === "default");
        if (hasDefaultId) {
          return device.deviceId === "default";
        }
        return index === 0;
      }
    }
    return !activeDeviceId && (index === 0 || device.deviceId === "default");
  };

  const isDefaultDevice = (device: MediaDeviceInfo) => {
    return (
      device.deviceId === "default" ||
      device.label.toLowerCase().includes("default")
    );
  };

  const getCleanLabel = (device: MediaDeviceInfo, index: number) => {
    if (device.label && device.label.trim().length > 0) {
      return device.label;
    }
    return isAudio ? `Microphone ${index + 1}` : `Camera ${index + 1}`;
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      {/* Unified Google Meet Style Split Button Pill */}
      <div
        className={`inline-flex items-center rounded-full transition-all duration-200 shadow-sm ${
          enabled
            ? "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700"
            : "bg-red-500 hover:bg-red-600 text-white ring-2 ring-red-300/60"
        } ${disabled ? "opacity-60 pointer-events-none" : ""}`}
      >
        {/* Main Toggle Button */}
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          className={`flex h-10 w-9 sm:h-12 sm:w-11 items-center justify-center rounded-l-full transition-colors ${
            enabled ? "hover:bg-slate-200 dark:hover:bg-slate-700" : "hover:bg-red-600"
          }`}
          title={mainTitle}
          aria-label={mainTitle}
        >
          {isAudio ? (
            enabled ? (
              <Mic className="h-4 w-4 sm:h-5 sm:w-5" />
            ) : (
              <MicOff className="h-4 w-4 sm:h-5 sm:w-5" />
            )
          ) : enabled ? (
            <VideoIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          ) : (
            <VideoOff className="h-4 w-4 sm:h-5 sm:w-5" />
          )}
        </button>

        {/* Vertical Divider */}
        <span
          className={`h-3.5 sm:h-5 w-px ${
            enabled ? "bg-slate-300 dark:bg-slate-700" : "bg-red-400/80"
          }`}
          aria-hidden="true"
        />

        {/* Small Arrow / Chevron Button */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          disabled={disabled}
          className={`flex h-10 w-5 sm:h-12 sm:w-6 items-center justify-center rounded-r-full transition-colors ${
            enabled
              ? "hover:bg-slate-300/60 dark:hover:bg-slate-700/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              : "hover:bg-red-700/60 text-white/90 hover:text-white"
          }`}
          title={chevronTitle}
          aria-label={chevronTitle}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <ChevronUp
            className={`h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform duration-200 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>

      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-2xs sm:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Floating Device Picker Dropdown Popover */}
      {isOpen && (
        <div
          className="fixed bottom-20 left-3 right-3 sm:absolute sm:bottom-full sm:mb-2.5 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto sm:w-80 z-50 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-2.5 text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
          role="dialog"
          aria-label={isAudio ? "Microphone Settings" : "Camera Settings"}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
                {isAudio ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <VideoIcon className="h-3.5 w-3.5" />
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-white">
                  {isAudio ? "Select Microphone" : "Select Camera"}
                </h4>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  {displayDevices.length > 0
                    ? `${displayDevices.length} device${displayDevices.length > 1 ? "s" : ""} available`
                    : "System default input"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-md text-slate-400 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Device List */}
          <div className="mt-1.5 max-h-56 overflow-y-auto space-y-1 pr-0.5">
            {displayDevices.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                Using system default device. Plug in an external mic or camera to switch.
              </div>
            ) : (
              displayDevices.map((device, idx) => {
                const active = isDeviceActive(device, idx);
                const isDefault = isDefaultDevice(device);
                const isCurrentlySwitching = switchingId === device.deviceId;
                const label = getCleanLabel(device, idx);

                return (
                  <button
                    key={device.deviceId || idx}
                    type="button"
                    onClick={() => handleSelectDevice(device.deviceId)}
                    disabled={isCurrentlySwitching}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-colors group ${
                      active
                        ? "bg-brand-50 dark:bg-brand-950/50 text-brand-900 dark:text-brand-200 border border-brand-200/80 dark:border-brand-700/80 font-medium"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isAudio ? (
                        <Mic
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active
                              ? "text-brand-600 dark:text-brand-400"
                              : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                          }`}
                        />
                      ) : (
                        <VideoIcon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active
                              ? "text-brand-600 dark:text-brand-400"
                              : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                          }`}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="truncate block font-medium leading-tight">
                          {label}
                        </span>
                        {isDefault && (
                          <span className="inline-block text-[9px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">
                            Default
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center">
                      {isCurrentlySwitching ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600 dark:text-brand-400" />
                      ) : active ? (
                        <div className="flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-400 bg-white/80 dark:bg-slate-800 px-1.5 py-0.5 rounded-md border border-brand-200 dark:border-brand-700 shadow-2xs">
                          <Check className="h-3 w-3 stroke-[3]" />
                          <span>Active</span>
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer hint */}
          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between px-2 text-[10px] text-slate-400 dark:text-slate-500">
            <span>Plug in device to switch</span>
            {displayDevices.length > 0 && (
              <span className="font-medium text-slate-500 dark:text-slate-400">
                {activeDeviceId ? "Connected" : "Default"}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
