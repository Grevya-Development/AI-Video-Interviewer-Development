import React from "react";

interface GrevyaEmblemProps {
  className?: string;
  size?: number;
  variant?: "brand" | "mono" | "dark";
}

/**
 * Official Grevya Logo Emblem (from public/grevya-icon.svg)
 */
export function GrevyaEmblem({
  className = "",
  size = 36,
}: GrevyaEmblemProps) {
  return (
    <img
      src="/grevya-icon.svg"
      alt="Grevya Logo"
      width={size}
      height={size}
      className={`shrink-0 object-contain transition-all duration-300 group-hover:scale-105 ${className}`}
      style={{ width: size, height: size }}
      loading="eager"
    />
  );
}

