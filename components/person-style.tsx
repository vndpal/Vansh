import type { Gender } from "@/lib/types";

// Heritage Sage for men, Plum Rose for women: warm archival borders, tints, and indicator dots.
export const genderStyle: Record<
  Gender,
  { border: string; tint: string; stripe: string; dot: string; badge: string; label: string }
> = {
  male: {
    border: "border-[#2D6A62]/45",
    tint: "bg-[#F4F9F7]",
    stripe: "bg-[#2D6A62]",
    dot: "bg-[#2D6A62]",
    badge: "bg-[#E2EFEA] text-[#22524B]",
    label: "Male",
  },
  female: {
    border: "border-[#9E4770]/45",
    tint: "bg-[#FCF4F8]",
    stripe: "bg-[#9E4770]",
    dot: "bg-[#9E4770]",
    badge: "bg-[#F6E3ED] text-[#7D3256]",
    label: "Female",
  },
};

export const HEAD_HINT = "Family head — tap to inspect, highlight family, or add members";

/** Compact badge marking a family head. */
export function HeadTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full bg-[#2D6A62] px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-white ${className}`}
    >
      Head
    </span>
  );
}

export const uiClasses = {
  primaryBtn:
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#8C3B2B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#732E20] active:bg-[#5E2418] disabled:opacity-50",
  secondaryBtn:
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#DED4C4] bg-[#FFFDF9] px-3.5 py-2 text-sm font-medium text-[#1F1A17] transition-colors hover:bg-[#F3EDE2] active:bg-[#EAE1D2] disabled:opacity-50",
  compactBtn:
    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#DED4C4] bg-[#FFFDF9] px-3 py-1.5 text-sm font-medium text-[#1F1A17] transition-colors hover:bg-[#F3EDE2] disabled:opacity-50",
  input:
    "w-full rounded-xl border border-[#D8CFC0] bg-[#FFFDF9] px-3.5 py-2.5 text-base text-[#1F1A17] placeholder:text-[#9A8D7E] focus:border-[#8C3B2B] focus:outline-none focus:ring-2 focus:ring-[#8C3B2B]/20",
};
