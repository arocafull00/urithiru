"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "./ui/input";

export const controlClass =
  "block w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

export function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block min-w-0 space-y-1.5", className)}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export function TextField({
  label, value, onChange, maxLength, placeholder, type, className,
}: {
  label: string; value: string; onChange: (value: string) => void; maxLength?: number; placeholder?: string; type?: "date"; className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <Input type={type} value={value} maxLength={maxLength} placeholder={placeholder} autoComplete="off" onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

export function TextArea({
  label, value, onChange, maxLength, rows = 2, className,
}: {
  label: string; value: string; onChange: (value: string) => void; maxLength: number; rows?: number; className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <textarea value={value} rows={rows} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className={cn(controlClass, "resize-y")} />
    </Field>
  );
}

export function SelectField<T extends string>({
  label, value, onChange, options,
}: {
  label: string; value: T; onChange: (value: T) => void; options: readonly (readonly [T, string])[];
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value as T)} className={cn(controlClass, "h-9 py-1")}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </Field>
  );
}

const plain = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: false });

export type NumberKind = "decimal" | "integer" | "euros";

export function parseNumber(text: string, kind: NumberKind, min: number, max: number): { value: number | null; invalid: boolean } {
  const clean = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!clean) return { value: null, invalid: false };
  const number = Number(clean);
  if (!Number.isFinite(number) || number < min || number > max || (kind === "integer" && !Number.isInteger(number))) return { value: null, invalid: true };
  return { value: kind === "euros" ? Math.round(number * 100) : number, invalid: false };
}

export function NumberField({
  label, value, onChange, kind = "decimal", min = 0, max,
}: {
  label: string; value: number | null; onChange: (value: number | null) => void; kind?: NumberKind; min?: number; max: number;
}) {
  const [text, setText] = useState(() => (value === null ? "" : plain.format(kind === "euros" ? value / 100 : value)));
  const [invalid, setInvalid] = useState(false);
  return (
    <Field label={label}>
      <Input
        value={text}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          setText(event.target.value);
          const result = parseNumber(event.target.value, kind, min, max);
          setInvalid(result.invalid);
          onChange(result.value);
        }}
      />
    </Field>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-primary" />
      {label}
    </label>
  );
}
