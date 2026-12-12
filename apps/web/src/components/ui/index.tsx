"use client";
// Набор базовых компонентов в стиле shadcn/ui (Tailwind, без лишних зависимостей)
import clsx from "clsx";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export const cn = clsx;

export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" | "danger" | "success"; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-primary text-white hover:brightness-110",
        variant === "success" && "bg-doctor text-white hover:brightness-110",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        variant === "outline" && "border border-border bg-card hover:bg-background",
        variant === "ghost" && "hover:bg-background",
        className,
      )}
    />
  );
}

export function Card({ className, children, title, action }: { className?: string; children: ReactNode; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-4 shadow-sm", className)}>
      {title ? (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold", className ?? "bg-background text-muted")}>{children}</span>;
}

export function Input({ label, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <label className="block">
      {label ? <span className="mb-1 block text-xs font-semibold text-muted">{label}</span> : null}
      <input {...p} className={cn("h-10 w-full rounded-lg border border-border bg-card px-3 text-sm", className)} />
    </label>
  );
}

export function Textarea({ label, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className="block">
      {label ? <span className="mb-1 block text-xs font-semibold text-muted">{label}</span> : null}
      <textarea {...p} className={cn("min-h-[72px] w-full rounded-lg border border-border bg-card p-3 text-sm", className)} />
    </label>
  );
}

export function Select({ label, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block">
      {label ? <span className="mb-1 block text-xs font-semibold text-muted">{label}</span> : null}
      <select {...p} className={cn("h-10 w-full rounded-lg border border-border bg-card px-3 text-sm", className)}>
        {children}
      </select>
    </label>
  );
}

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div role="tablist" className="inline-flex rounded-lg bg-background p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("rounded-md px-3 py-1.5 text-sm font-medium", value === o.value ? "bg-card shadow-sm" : "text-muted")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted">{children}</p>;
}

export function Spinner() {
  return <div className="py-8 text-center text-sm text-muted" role="status">Загрузка…</div>;
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{(error as Error).message}</div>;
}

/** Флаг отклонения: цвет + текст + стрелка — информация не передаётся только цветом */
export function Flag({ flag }: { flag: string }) {
  if (flag === "high") return <span className="font-bold text-red-700 dark:text-red-400">↑ выше нормы</span>;
  if (flag === "low") return <span className="font-bold text-amber-700 dark:text-amber-400">↓ ниже нормы</span>;
  return <span className="text-emerald-700 dark:text-emerald-400">норма</span>;
}
