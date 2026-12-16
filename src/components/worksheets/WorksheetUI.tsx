import type { ReactNode } from "react";
import { ArrowLeft, Check, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface WorksheetShellProps {
  category: string;
  title: string;
  description?: string;
  onBack?: () => void;
  isSaving: boolean;
  isCompleted: boolean;
  onSave: () => void;
  onComplete: () => void;
  children: ReactNode;
}

export function WorksheetShell({
  category,
  title,
  description,
  onBack,
  isSaving,
  isCompleted,
  onSave,
  onComplete,
  children,
}: WorksheetShellProps) {
  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
        <header className="border-b border-border pb-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              {onBack && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onBack}
                  className="-ml-2 mt-0.5 h-8 shrink-0 gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft size={14} /> Back
                </Button>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                  {category}
                </p>
                <h1 className="mt-1 font-serif text-[24px] font-medium leading-tight tracking-[-0.02em] text-foreground sm:text-[27px]">
                  {title}
                </h1>
                {description && (
                  <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 pt-1">
              {isSaving ? (
                <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <Loader2 size={13} className="animate-spin" /> Saving…
                </span>
              ) : isCompleted ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary-strong">
                  <Check size={12} /> Completed
                </span>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onSave}
                  className="h-8 gap-1.5 rounded-lg text-[12px]"
                >
                  <Save size={13} /> Save
                </Button>
              )}
            </div>
          </div>
        </header>

        <div className="mt-6 overflow-hidden rounded-xl border border-border/70 bg-card divide-y divide-border/60">
          {children}
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-[12px] text-muted-foreground">
            Answers save automatically to your account as you write.
          </p>
          {isCompleted ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-[12px] font-semibold text-primary-strong">
              <Check size={13} /> Completed
            </span>
          ) : (
            <Button onClick={onComplete} className="h-9 rounded-lg px-4 text-[13px]">
              Mark complete
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}

interface WorksheetFieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function WorksheetField({
  label,
  placeholder,
  value,
  onChange,
  disabled,
}: WorksheetFieldProps) {
  return (
    <div className="p-4 sm:p-5">
      <label className="block text-[13px] font-semibold leading-snug tracking-tight text-foreground">
        {label}
      </label>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="mt-2 min-h-[88px] w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60"
      />
    </div>
  );
}

interface WorksheetCheckProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function WorksheetCheck({ label, checked, onChange, disabled }: WorksheetCheckProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer select-none items-center gap-3 p-4 text-[13px] font-medium text-foreground sm:p-5",
        disabled && "cursor-not-allowed opacity-60"
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-border accent-primary"
      />
      {label}
    </label>
  );
}
