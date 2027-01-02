import { confirmAction } from "@/lib/confirm";
import * as React from "react";
import { Flag, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { PATHWAY_DIRECTION } from "@/lib/pathway-direction";
import type { FindingPriority } from "@/components/crm/v2/v2-utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatZone, isZoneValue } from "@/data/protocol-log";
import { PATHWAY_SHORT_LABEL, type ReflexCorrection } from "./types";

interface Props {
  corrections: ReflexCorrection[];
  isPriority: boolean;
  priorityTier?: FindingPriority | null;
  onToggleHolding: (id: string) => void;
  /** Planned → applied (not clear yet). */
  onMarkApplied?: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit?: (correction: ReflexCorrection) => void;
}

const pill = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none";
const tone = {
  priority: "bg-primary/10 border-primary/25 text-primary-strong dark:text-primary",
  primaryPriority: "bg-gold/15 border-gold/40 text-gold-strong dark:text-gold",
  overflow: "bg-muted/60 border-border/60 text-muted-foreground hover:bg-muted",
};

const timerBarColor = (correction: ReflexCorrection) => {
  const m = correction.details?.correctionTimerMinutes;
  if (m === 3) return "bg-amber-400";
  if (m === 6) return "bg-amber-500";
  if (m === 9) return "bg-primary";
  return null;
};

const CorrectionPill = React.forwardRef<HTMLButtonElement, { correction: ReflexCorrection; onClick?: React.MouseEventHandler<HTMLButtonElement> }>(
  ({ correction, onClick, ...props }, ref) => {
    const direction = PATHWAY_DIRECTION[correction.direction];
    const Icon = direction.Icon;
    const bar = timerBarColor(correction);
    const planned = correction.applied === false;
    const statusText = planned ? "Planned" : correction.holding ? "Clear" : "";
    return (
      <button
        ref={ref}
        type="button"
        {...props}
        onClick={(e) => { e.stopPropagation(); onClick?.(e); }}
        className={cn(
          pill,
          "relative max-w-[180px] overflow-hidden pl-2.5",
          correction.holding
            ? "bg-cleared/10 border-cleared/25 text-cleared"
            : planned
              ? "border-dashed border-muted-foreground/40 bg-muted/40 text-muted-foreground"
              : direction.tint,
        )}
        title={`${PATHWAY_SHORT_LABEL[correction.pathway]}${planned ? " · Planned (not applied)" : correction.holding ? " · Clear" : ""}${bar ? ` · ${correction.details?.correctionTimerMinutes} min timer` : ""}`}
      >
        {bar && <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1 rounded-l-full", bar)} />}
        <Icon size={10} className="shrink-0" />
        <span className="truncate">
          {PATHWAY_SHORT_LABEL[correction.pathway]}
          {statusText ? ` · ${statusText}` : ""}
        </span>
      </button>
    );
  }
);
CorrectionPill.displayName = "CorrectionPill";

function detailSummary(correction: ReflexCorrection): string[] {
  const d = correction.details ?? {};
  const out: string[] = [];
  const z1 = isZoneValue(d.zone1) ? formatZone(d.zone1) : null;
  const z2 = isZoneValue(d.zone2) ? formatZone(d.zone2) : null;
  if (z1 || z2) out.push([z1 ?? "—", z2 ?? "—"].join(" → "));
  if (typeof d.method === "string" && d.method) out.push(d.method);
  if (typeof d.emotion === "string" && d.emotion) out.push(d.emotion);
  if (typeof d.organ === "string" && d.organ) out.push(d.organ);
  if (typeof d.retest === "string" && d.retest) out.push(`Retest: ${d.retest}`);
  return out;
}

function CorrectionDetail({ correction, onToggleHolding, onMarkApplied, onRemove, onEdit }: { correction: ReflexCorrection; onToggleHolding: () => void; onMarkApplied?: () => void; onRemove: () => void; onEdit?: () => void }) {
  const summary = detailSummary(correction);
  const planned = correction.applied === false;
  const statusLine = correction.holding ? "Applied · clear" : planned ? "Planned · not applied yet" : "Applied · not clear";
  const badge = correction.holding ? "Clear" : planned ? "Planned" : "Applied";
  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-background p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-foreground">
            {PATHWAY_SHORT_LABEL[correction.pathway]}
            <span className="ml-1 text-muted-foreground">· {correction.direction}</span>
          </p>
          <p className="text-[11px] text-muted-foreground">{statusLine}</p>
        </div>
        <span className={cn(
          pill,
          correction.holding
            ? "bg-cleared/10 border-cleared/25 text-cleared"
            : planned
              ? "border-dashed border-muted-foreground/40 bg-muted/40 text-muted-foreground"
              : PATHWAY_DIRECTION[correction.direction].tint,
        )}>
          {badge}
        </span>
      </div>
      {summary.length > 0 && (
        <div className="space-y-0.5">
          {summary.map((line, i) => <p key={i} className="text-[11px] leading-relaxed text-muted-foreground">{line}</p>)}
        </div>
      )}
      {correction.note && <p className="text-[11px] leading-relaxed text-muted-foreground">{correction.note}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {onEdit && <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={onEdit}>Edit</Button>}
        {planned ? (
          <>
            {onMarkApplied && (
              <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={onMarkApplied}>
                Mark applied
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={onToggleHolding}>
              Mark clear
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={onToggleHolding}>
            {correction.holding ? "Mark not clear" : "Mark clear"}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" className="h-7 rounded-lg px-2 text-[11px] text-muted-foreground hover:text-destructive" onClick={async () => { if (await confirmAction({ title: "Remove this correction?", confirmLabel: "Remove" })) onRemove(); }}>
          Remove
        </Button>
      </div>
    </div>
  );
}

export function ReflexCorrectionPills({ corrections, isPriority, priorityTier = isPriority ? "priority" : null, onToggleHolding, onMarkApplied, onRemove, onEdit }: Props) {
  const rank = (c: ReflexCorrection) => c.holding ? 0 : c.applied === false ? 2 : 1;
  const sorted = [...corrections].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return b.createdAt.localeCompare(a.createdAt);
  });
  const visible: Array<{ kind: "priority" } | { kind: "correction"; correction: ReflexCorrection }> = [];
  if (isPriority) visible.push({ kind: "priority" });
  for (const c of sorted) {
    if (visible.length >= 2) break;
    visible.push({ kind: "correction", correction: c });
  }
  const visibleIds = new Set(visible.flatMap(v => v.kind === "correction" ? [v.correction.id] : []));
  const overflow = sorted.filter(c => !visibleIds.has(c.id));
  if (visible.length === 0 && overflow.length === 0) return null;

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {visible.map((item) =>
        item.kind === "priority" ? (
          <span
            key="priority"
            className={cn(pill, priorityTier === "primary" ? tone.primaryPriority : tone.priority, "px-1.5")}
            title={priorityTier === "primary" ? "Primary priority" : "Priority"}
          >
            {priorityTier === "primary" ? <Star size={10} fill="currentColor" /> : <Flag size={10} />}
          </span>
        ) : (
          <Popover key={item.correction.id}>
            <PopoverTrigger asChild>
              <CorrectionPill correction={item.correction} />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-2">
              <CorrectionDetail
                correction={item.correction}
                onToggleHolding={() => onToggleHolding(item.correction.id)}
                onMarkApplied={onMarkApplied ? () => onMarkApplied(item.correction.id) : undefined}
                onRemove={() => onRemove(item.correction.id)}
                onEdit={onEdit ? () => onEdit(item.correction) : undefined}
              />
            </PopoverContent>
          </Popover>
        ),
      )}
      {overflow.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={cn(pill, tone.overflow)}>+{overflow.length}</button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 space-y-2 p-2">
            <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">Corrections</p>
            {overflow.map((c) => (
              <CorrectionDetail
                key={c.id}
                correction={c}
                onToggleHolding={() => onToggleHolding(c.id)}
                onMarkApplied={onMarkApplied ? () => onMarkApplied(c.id) : undefined}
                onRemove={() => onRemove(c.id)}
                onEdit={onEdit ? () => onEdit(c) : undefined}
              />
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
