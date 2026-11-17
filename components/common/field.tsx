import { cn } from "@/lib/utils";

// Form pieces in the app's own style: hairline borders, gold focus ring,
// 16px text on touch screens so iOS does not zoom in.

export function FieldLabel({ htmlFor, children, hint }: { htmlFor?: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px] font-medium text-ink-2">
      {children}
      {hint && <span className="text-[11.5px] font-normal text-ink-3">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-10 w-full rounded-md border border-line-strong bg-main px-3 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-gold-line focus:ring-2 focus:ring-gold/30 disabled:opacity-50 aria-invalid:border-destructive pointer-coarse:h-12 pointer-coarse:text-[16px]";

export function TextInput({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(inputClass, "h-auto min-h-[84px] resize-y py-2.5 leading-snug pointer-coarse:h-auto", className)}
      {...props}
    />
  );
}

/** A row of choices that behaves like radio buttons. */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
  label,
  allowNone = false,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  label: string;
  allowNone?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected && allowNone ? null : option.value)}
            className={cn(
              "h-8 rounded-full border px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:px-3.5 pointer-coarse:text-[14px]",
              selected ? "border-gold bg-gold-soft text-gold" : "border-line-strong text-ink-2 hover:border-ink-4 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function FormError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-[#ff8a8e]">
      {children}
    </p>
  );
}
