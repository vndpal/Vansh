"use client";

import { useEffect } from "react";

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Responsive container: a mobile bottom sheet overlay on small screens and a docked
 * right-hand drawer on medium+ viewports.
 */
export default function SideSheet({ title, subtitle, onBack, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end md:static md:inset-auto md:z-auto md:block md:w-[400px] md:shrink-0">
      {/* Backdrop scrim on mobile */}
      <div
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 bg-[#1F1A17]/30 backdrop-blur-[1px] md:hidden"
      />

      <aside
        aria-label={title}
        className="relative z-10 flex max-h-[86dvh] w-full flex-col rounded-t-2xl border-t border-[#E4DCCF] bg-[#FFFDF9] shadow-[0_-12px_36px_-12px_rgba(31,26,23,0.2)] md:h-full md:max-h-none md:rounded-none md:border-l md:border-t-0 md:shadow-none"
      >
        {/* Mobile grab indicator */}
        <div className="flex justify-center pt-2.5 md:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-[#D8CFC0]" />
        </div>

        <div className="flex items-center gap-2 border-b border-[#EFE8DC] px-4 py-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4A4036] hover:bg-[#F3EDE2]"
            >
              <svg viewBox="0 0 20 20" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12.5 4.5L7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="font-display truncate text-lg font-semibold text-[#1F1A17]">{title}</h2>
            {subtitle && <p className="truncate text-xs text-[#6B5E52]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#6B5E52] hover:bg-[#F3EDE2] hover:text-[#1F1A17]"
          >
            <svg viewBox="0 0 20 20" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </aside>
    </div>
  );
}
