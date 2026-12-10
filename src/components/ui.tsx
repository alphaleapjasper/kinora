"use client";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { forwardRef, useState, useSyncExternalStore } from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true once running in the browser. */
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "outline" | "danger";
  size?: "xs" | "sm" | "md" | "lg";
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant = "secondary", size = "md", ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 select-none whitespace-nowrap",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98]",
        size === "xs" && "h-7 px-2.5 text-xs rounded-lg",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" && "bg-brand text-white shadow-[0_8px_30px_-8px_rgba(236,107,201,0.55)] hover:brightness-110",
        variant === "secondary" && "bg-ink-700 text-fog-50 hover:bg-ink-600 border border-white/[0.06]",
        variant === "ghost" && "text-fog-300 hover:text-fog-50 hover:bg-white/[0.05]",
        variant === "outline" && "border border-white/10 text-fog-100 hover:bg-white/[0.04] hover:border-white/20",
        variant === "danger" && "bg-danger/15 text-danger hover:bg-danger/25",
        className,
      )}
      {...props}
    />
  );
});

export function IconButton({ className, label, active, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fog-400 transition-colors hover:bg-white/[0.06] hover:text-fog-50 disabled:opacity-30 disabled:pointer-events-none",
        "focus-visible:outline-2 focus-visible:outline-violet",
        active && "bg-white/[0.08] text-fog-50",
        className,
      )}
      {...props}
    />
  );
}

export function Chip({ className, active, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-all whitespace-nowrap",
        active ? "border-transparent bg-fog-50 text-ink-950 font-medium" : "border-white/[0.08] bg-white/[0.03] text-fog-300 hover:border-white/20 hover:text-fog-50",
        "focus-visible:outline-2 focus-visible:outline-violet",
        className,
      )}
      {...props}
    />
  );
}

export function Badge({ className, tone = "neutral", ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "violet" | "mint" | "amber" | "danger" | "ember" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none",
        tone === "neutral" && "bg-white/[0.07] text-fog-300",
        tone === "violet" && "bg-violet/15 text-violet",
        tone === "mint" && "bg-mint/15 text-mint",
        tone === "amber" && "bg-amber/15 text-amber",
        tone === "danger" && "bg-danger/15 text-danger",
        tone === "ember" && "bg-ember/15 text-ember",
        className,
      )}
      {...props}
    />
  );
}

export function Segmented<T extends string>({ value, options, onChange, size = "sm", className }: { value: T; options: { value: T; label: React.ReactNode; title?: string }[]; onChange: (v: T) => void; size?: "xs" | "sm"; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-lg border border-white/[0.06] bg-ink-850 p-0.5", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md font-medium transition-colors",
            size === "xs" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
            value === o.value ? "bg-ink-600 text-fog-50 shadow-sm" : "text-fog-500 hover:text-fog-200",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-60", checked ? "bg-violet" : "bg-ink-600")}
    >
      <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between text-[11px] font-medium uppercase tracking-wider text-fog-500">
        {label}
        {hint && <span className="normal-case tracking-normal text-fog-600">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-white/[0.07] bg-ink-850 px-3 py-2 text-sm text-fog-50 placeholder:text-fog-600 outline-none transition-colors focus:border-violet/60 focus:bg-ink-800";

export function Select<T extends string>({
  value,
  options,
  onChange,
  className,
  "aria-label": ariaLabel,
}: {
  value: T;
  options: readonly T[] | { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
  "aria-label"?: string;
}) {
  const opts = (options as (T | { value: T; label: string })[]).map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  return (
    <select value={value} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value as T)} className={cn(inputCls, "h-8 cursor-pointer py-0 pr-7 text-[13px]", className)}>
      {opts.map((o) => (
        <option key={o.value} value={o.value} className="bg-ink-800">
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 font-mono text-[10px] text-fog-400">{children}</kbd>;
}

export function Credits({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-mono tabular-nums", className)}>
      <span className="inline-block h-2 w-2 rounded-full bg-brand" />
      {value.toLocaleString()}
    </span>
  );
}

export function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

/**
 * Local draft that commits on blur (or Enter for single-line inputs), so typing forms
 * one undo step and outside edits (e.g. by the Director) show up when not focused.
 */
export function useCommit(value: string, onCommit: (v: string) => void, opts: { allowEmpty?: boolean; multiline?: boolean } = {}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const [prev, setPrev] = useState(value);
  if (!focused && value !== prev) {
    setPrev(value);
    setDraft(value);
  }
  const commit = () => {
    if (!opts.allowEmpty && !draft.trim()) {
      setDraft(value);
      return;
    }
    if (draft !== value) onCommit(draft);
  };
  return {
    value: draft,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false);
      commit();
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (!opts.multiline || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        (e.target as HTMLElement).blur();
      }
      if (e.key === "Escape") {
        setDraft(value);
        requestAnimationFrame(() => (e.target as HTMLElement).blur());
      }
    },
  };
}
