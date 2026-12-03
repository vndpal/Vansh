"use client";

import { useRef, useState } from "react";

export default function LoginPage() {
  const [pin, setPin] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submitPin(nextPin: string) {
    if (nextPin.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: nextPin }),
      });
      if (response.ok) {
        window.location.replace("/");
        return;
      }
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "Incorrect PIN. Please try again.");
      setPin("");
      inputRef.current?.focus();
    } catch {
      setError("Could not reach the server.");
    }
    setBusy(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    submitPin(pin);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPin(cleaned);
    if (error) setError("");
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#FAF7F2] px-4 py-8">
      {/* Subtle warm radial glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(217,119,6,0.08),_transparent_55%)]"
      />

      <form
        onSubmit={submit}
        className="relative w-full max-w-sm space-y-6 rounded-2xl border border-[#E4DCCF] bg-[#FFFDF9] p-7 shadow-[0_12px_36px_-12px_rgba(31,26,23,0.14)]"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DCCF] bg-[#F3EDE2] text-[#8C3B2B]">
            <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M12 21v-9m0 0c0-3.5-2.5-6-6-6m6 6c0-3.5 2.5-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="5" r="2" />
              <circle cx="6" cy="6" r="1.75" />
              <circle cx="18" cy="6" r="1.75" />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1F1A17]">Vansh</h1>
          <p className="mt-1 text-sm text-[#6B5E52]">Private family tree &amp; archive</p>
        </div>

        <div className="space-y-2.5">
          <label htmlFor="pin" className="block text-center text-sm font-medium text-[#4A4036]">
            Enter the 6-digit family PIN
          </label>

          <div
            onClick={() => inputRef.current?.focus()}
            className="relative mx-auto flex max-w-[288px] cursor-text items-center justify-between gap-2"
          >
            <input
              ref={inputRef}
              id="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="current-password"
              autoFocus
              maxLength={6}
              aria-label="6-digit family PIN"
              className="absolute inset-0 h-full w-full cursor-text opacity-0 text-base"
              value={pin}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={handleChange}
            />
            {Array.from({ length: 6 }, (_, i) => {
              const filled = i < pin.length;
              const isCurrent = focused && (i === pin.length || (pin.length === 6 && i === 5));
              return (
                <div
                  key={i}
                  aria-hidden
                  className={`flex h-12 flex-1 items-center justify-center rounded-xl border transition-all ${
                    error
                      ? "border-rose-400 bg-rose-50/60"
                      : isCurrent
                        ? "border-[#8C3B2B] bg-white ring-2 ring-[#8C3B2B]/20"
                        : filled
                          ? "border-[#C7B9A5] bg-[#F8F3EA]"
                          : "border-[#E4DCCF] bg-[#FAF7F2]"
                  }`}
                >
                  {filled && <span className="h-2.5 w-2.5 rounded-full bg-[#1F1A17]" />}
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-sm text-rose-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || pin.length !== 6}
          className="flex min-h-11 w-full items-center justify-center rounded-xl bg-[#8C3B2B] py-2.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#732E20] disabled:opacity-45"
        >
          {busy ? "Unlocking..." : "Open family tree"}
        </button>
      </form>
    </main>
  );
}
