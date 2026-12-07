import React from "react";

/**
 * Official Grevya 4-Color Accent Stripe
 * Matches Grevya's signature design system: Red, Green, Yellow, Blue
 */
export function GrevyaStripe({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex h-[3px] w-full overflow-hidden ${className}`}>
      <div className="flex-1 bg-[#F25022]" />
      <div className="flex-1 bg-[#80BA01]" />
      <div className="flex-1 bg-[#FFB900]" />
      <div className="flex-1 bg-[#02A4EF]" />
    </div>
  );
}
