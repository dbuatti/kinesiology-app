import React from "react";
import { Link } from "react-router-dom";
import { ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StimXMark } from "./StimXMark";
import { PathwayRow } from "@/components/crm/reflex-corrections/PathwayRow";
import type { ItemCorrection } from "@/components/crm/reflex-corrections/types";
import type { FindingPriority } from "@/components/crm/v2/v2-utils";
import { getMuscleInfo } from "@/data/muscle-info-data";
import type { CranialNerve } from "@/data/cranial-nerve-data";
import {
  INTRINSIC_GRID_MUSCLES,
  muscleMidlineKey,
  muscleSideKey,
  muscleMatches,
  type MuscleGridState,
} from "./muscle-grid-data";
import {
    PRIMITIVE_TRACKS,
    NERVE_GROUPS,
    NUCLEI_COLORS,
    nerveStimEntries,
    primitiveStimKey,
    primitiveStimKeyAt,
    primitiveSideKey,
    cranialStimKey,
    cranialSideKey,
    cranialNerveInhibKey,
    isLateralStim,
    primitiveReflexMatches,
    cranialLineMatches,
  } from "./pathway-reflex-stim-data";

interface PathwayReflexStimGridBoardProps {
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
  query: string;
  activeTab: "reflexes" | "nerves" | "muscles";
  muscleState?: Record<string, MuscleGridState>;
  onMuscleToggle?: (key: string) => void;
  showOnlyInhibited?: boolean;
  corr?: ReturnType<typeof import("@/components/crm/reflex-corrections/useItemCorrections").useItemCorrections>;
}

type GridCorr = NonNullable<PathwayReflexStimGridBoardProps["corr"]>;

/** Lateral pairs show primary if either side is primary, else priority. */
const priorityTierFor = (
  corr: GridCorr,
  category: string,
  itemName: string,
  sides?: Array<"L" | "R">,
): FindingPriority | null => {
  if (!sides) return corr.getPriorityTier(category, itemName);
  const tiers = sides.map((side) => corr.getPriorityTier(category, itemName, side));
  return tiers.includes("primary") ? "primary" : tiers.includes("priority") ? "priority" : null;
};

const SectionHeader = ({ children }: { children: React.ReactNode }) => (
  <div className="flex items-center gap-2 px-3 py-2.5">
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-foreground">{children}</p>
  </div>
);

const ColumnHeader = ({ cellLabel }: { cellLabel: string }) => (
  <div className="flex items-stretch border-b border-border/50 bg-muted/30">
    <div className="flex w-72 shrink-0 items-center border-r border-border/50 px-4 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">Reflex</p>
    </div>
    <div className="flex flex-1 items-center px-4 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">Stim</p>
    </div>
    <div className="flex w-24 shrink-0 items-center justify-center border-l border-border/50 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">{cellLabel}</p>
    </div>
  </div>
);

const MarkButton = ({
  marked,
  active,
  onClick,
  title,
}: {
  marked: boolean;
  active?: boolean;
  onClick: () => void;
  title: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={marked}
    title={title}
    className={cn(
      "relative flex h-11 w-11 items-center justify-center rounded-lg border-2 transition-all cursor-pointer active:scale-95 touch-manipulation [.touch-mode_&]:h-14 [.touch-mode_&]:w-14",
      marked
        ? "border-chart-destructive/60 bg-chart-destructive/15 text-chart-destructive"
        : active
          ? "border-yellow-400/80 bg-yellow-100/80 text-yellow-700"
          : "border-border text-muted-foreground hover:border-chart-destructive/40 hover:bg-chart-destructive/5"
    )}
  >
    {marked && <StimXMark className="w-6 h-6" />}
  </button>
);

const SideSplit = ({
  lKey,
  rKey,
  activeSide,
  checked,
  onToggle,
  itemTitle,
}: {
  lKey: string;
  rKey: string;
  activeSide?: "L" | "R" | "both";
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
  itemTitle: string;
}) => (
  <div className="flex overflow-hidden rounded-lg border-2 border-border">
    {(["L", "R"] as const).map((side, i) => {
      const key = side === "L" ? lKey : rKey;
      const marked = !!checked[key];
      const active = activeSide === side || activeSide === "both";
      return (
        <button
          key={side}
          type="button"
          onClick={() => onToggle(key)}
          aria-pressed={marked}
          title={`${side} — ${marked ? "showing, click to unmark" : itemTitle}`}
          className={cn(
            "relative flex h-11 w-12 items-center justify-center transition-colors cursor-pointer active:scale-95 touch-manipulation [.touch-mode_&]:h-14 [.touch-mode_&]:w-14",
            i === 0 && "border-r border-border",
            marked
              ? "bg-chart-destructive/15 text-chart-destructive"
              : active
                ? "bg-yellow-100/80 text-yellow-700"
                : "text-muted-foreground hover:bg-muted"
          )}
        >
          {marked ? <StimXMark className="w-6 h-6" /> : (
            <span className="text-sm font-semibold">{side}</span>
          )}
        </button>
      );
    })}
  </div>
);

const NerveInhib = ({
  nerve,
  checked,
  onToggle,
}: {
  nerve: { id: number; name: string; isLateralized?: boolean };
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
}) => {
  if (nerve.isLateralized) {
    return (
      <div className="flex overflow-hidden rounded-lg border-2 border-border">
        {(["L", "R"] as const).map((side, i) => {
          const key = cranialNerveInhibKey(nerve.id, side);
          const marked = !!checked[key];
          return (
            <button
              key={side}
              type="button"
              onClick={() => onToggle(key)}
              aria-pressed={marked}
              title={`${side} ${nerve.name} — ${marked ? "inhibited, click to unmark" : "mark inhibited"}`}
              className={cn(
                "relative flex h-9 w-9 items-center justify-center transition-colors cursor-pointer active:scale-95 touch-manipulation [.touch-mode_&]:h-11 [.touch-mode_&]:w-11",
                i === 0 && "border-r border-border",
                marked
                  ? "bg-chart-destructive/15 text-chart-destructive"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              {marked ? <StimXMark className="w-5 h-5" /> : (
                <span className="text-xs font-semibold">{side}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }
  const key = cranialNerveInhibKey(nerve.id);
  const marked = !!checked[key];
  return (
    <MarkButton
      marked={marked}
      onClick={() => onToggle(key)}
      title={marked ? `${nerve.name} — inhibited, click to unmark` : `${nerve.name} — mark inhibited`}
    />
  );
};

const ReflexRow = ({
  reflex,
  checked,
  onToggle,
  query,
  corr,
}: {
  reflex: { id: string; short: string; name: string; stimulus: string; inhibition: string; lateralized?: boolean; stims?: string[] };
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
  query: string;
  corr?: PathwayReflexStimGridBoardProps["corr"];
}) => {
  const match = primitiveReflexMatches(reflex, query);
  const lateral = !!reflex.lateralized;
  const stims = reflex.stims ?? [reflex.stimulus];
  return (
    <div>
      {stims.map((label, i) => {
        const itemName = reflex.stims?.length ? `${reflex.name} — ${label}` : reflex.name;
        const category = "primitiveReflexes";
        const side = undefined;
        const corrProps = corr ? {
          corrections: lateral ? [...corr.getCorrections(category, itemName, "L"), ...corr.getCorrections(category, itemName, "R")] : corr.getCorrections(category, itemName, side),
          isPriority: lateral ? (corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R")) : corr.isPriority(category, itemName, side),
          onTogglePriority: () => {
            if (lateral) {
              const next = !(corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R"));
              corr.setPriorityTier(category, itemName, "L", next ? "priority" : null);
              corr.setPriorityTier(category, itemName, "R", next ? "priority" : null);
            } else corr.togglePriority(category, itemName, side);
          },
          priorityTier: priorityTierFor(corr, category, itemName, lateral ? ["L", "R"] : undefined),
          onSetPriorityTier: (tier: FindingPriority | null) => {
            if (lateral) corr.setPriorityTierForSides(category, itemName, ["L", "R"], tier);
            else corr.setPriorityTier(category, itemName, side, tier);
          },
          onAddCorrection: (c: ItemCorrection) => corr.addCorrection(category, itemName, c, lateral ? "L" : side),
          onUpdateCorrection: (c: any) => { const s = lateral ? (corr.getCorrections(category, itemName, "L").some((x)=>x.id===c.id) ? "L" : corr.getCorrections(category, itemName, "R").some((x)=>x.id===c.id) ? "R" : "L") : side; corr.updateCorrection(category, itemName, c, s); },
          onToggleHolding: (id: string) => {
            if (lateral) {
              if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.toggleHolding(category, itemName, id, "L");
              else corr.toggleHolding(category, itemName, id, "R");
            } else corr.toggleHolding(category, itemName, id, side);
          },
          onRemoveCorrection: (id: string) => {
            if (lateral) {
              if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.removeCorrection(category, itemName, id, "L");
              else corr.removeCorrection(category, itemName, id, "R");
            } else corr.removeCorrection(category, itemName, id, side);
          },
        } : null;
        const row = (
          <div
            id={i === 0 ? `prim-row-${reflex.short}` : undefined}
            className={cn(
              "flex items-stretch border-t border-border/50 transition-colors",
              match && "bg-yellow-100/60",
              corrProps?.isPriority && "bg-primary/[0.03]"
            )}
          >
            <div className="flex w-72 shrink-0 items-center border-r border-border/50 bg-muted/30 px-4 py-3">
              {i === 0 ? (
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <Link
                      to="/resources?tab=primitive"
                      className="text-sm font-semibold text-foreground hover:text-chart-primary"
                    >
                      {reflex.short} — {reflex.name}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="rounded-xl max-w-[260px] text-[10px] leading-relaxed bg-foreground text-background border-none shadow-xl">
                    <p className="font-semibold uppercase tracking-[0.14em] text-[10px] mb-1">{reflex.short} — Inhibition</p>
                    <p className="font-medium">{reflex.inhibition}</p>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <span className="text-xs font-medium text-muted-foreground/60">
                  {reflex.short} · {i + 1}
                </span>
              )}
            </div>
            <div className="flex flex-1 items-center px-4 py-3 text-xs font-medium text-foreground/75">
              {label}
            </div>
            <div className="flex w-24 shrink-0 items-center justify-center border-l border-border/50 bg-muted/30 px-3 py-3">
              {lateral ? (
                <SideSplit
                  lKey={primitiveSideKey(reflex, "L")}
                  rKey={primitiveSideKey(reflex, "R")}
                  checked={checked}
                  onToggle={onToggle}
                  itemTitle={`mark ${reflex.name} showing`}
                />
              ) : reflex.stims?.length ? (
                <MarkButton
                  marked={!!checked[primitiveStimKeyAt(reflex, i)]}
                  onClick={() => onToggle(primitiveStimKeyAt(reflex, i))}
                  title={`${reflex.name} — ${label}, click to mark showing`}
                />
              ) : (
                <MarkButton
                  marked={!!checked[primitiveStimKey(reflex)]}
                  onClick={() => onToggle(primitiveStimKey(reflex))}
                  title={`${reflex.name} — click to mark showing`}
                />
              )}
            </div>
          </div>
        );
        return corrProps ? <PathwayRow key={i} itemName={itemName} {...corrProps}>{row}</PathwayRow> : <React.Fragment key={i}>{row}</React.Fragment>;
      })}
    </div>
  );
};

const NerveBlock = ({
  nerve,
  checked,
  onToggle,
  query,
  corr,
}: {
  nerve: CranialNerve;
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
  query: string;
  corr?: PathwayReflexStimGridBoardProps["corr"];
}) => {
  const entries = nerveStimEntries(nerve);
  const nerveInhibited =
    !nerve.isLateralized && !!checked[cranialNerveInhibKey(nerve.id)];
  return (
    <div className="border-t border-border/50">
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-2 bg-muted/30 px-4 py-2.5">
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Link
                to="/resources?tab=cranial"
                className="text-sm font-semibold text-foreground hover:text-chart-primary"
              >
                {nerve.name} — {nerve.latinName}
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" className="rounded-xl max-w-[260px] text-[10px] leading-relaxed bg-foreground text-background border-none shadow-xl">
              <p className="font-semibold uppercase tracking-[0.14em] text-[10px] mb-1">{nerve.name} — Reflex Point</p>
              <p className="font-medium">{nerve.reflexPoint}</p>
            </TooltipContent>
          </Tooltip>
          <span className="hidden truncate text-[10px] text-muted-foreground/70 lg:inline">
            {nerve.reflexPoint}
          </span>
        </div>
        <div className="flex w-24 shrink-0 items-center justify-center border-l border-border/50 bg-muted/30 px-3 py-2.5">
          <NerveInhib nerve={nerve} checked={checked} onToggle={onToggle} />
        </div>
      </div>
      {entries.map(({ line, index: i }) => {
        const lateral = isLateralStim(nerve.id, i);
        const match = cranialLineMatches(nerve, line, query);
        let activeSide: "L" | "R" | "both" | undefined;
        if (nerve.isLateralized) {
          const l = !!checked[cranialNerveInhibKey(nerve.id, "L")];
          const r = !!checked[cranialNerveInhibKey(nerve.id, "R")];
          if (l && r) activeSide = "both";
          else if (l) activeSide = "L";
          else if (r) activeSide = "R";
        }
        const itemName = `${nerve.name}: ${nerve.latinName} — ${line}`;
        const category = "cranialNerves";
        const corrProps = corr ? {
          corrections: lateral ? [...corr.getCorrections(category, itemName, "L"), ...corr.getCorrections(category, itemName, "R")] : corr.getCorrections(category, itemName),
          isPriority: lateral ? (corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R")) : corr.isPriority(category, itemName),
          onTogglePriority: () => {
            if (lateral) {
              const next = !(corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R"));
              corr.setPriorityTier(category, itemName, "L", next ? "priority" : null);
              corr.setPriorityTier(category, itemName, "R", next ? "priority" : null);
            } else corr.togglePriority(category, itemName);
          },
          priorityTier: priorityTierFor(corr, category, itemName, lateral ? ["L", "R"] : undefined),
          onSetPriorityTier: (tier: FindingPriority | null) => {
            if (lateral) corr.setPriorityTierForSides(category, itemName, ["L", "R"], tier);
            else corr.setPriorityTier(category, itemName, undefined, tier);
          },
          onAddCorrection: (c: ItemCorrection) => corr.addCorrection(category, itemName, c, lateral ? "L" : undefined),
          onToggleHolding: (id: string) => {
            if (lateral) {
              if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.toggleHolding(category, itemName, id, "L");
              else corr.toggleHolding(category, itemName, id, "R");
            } else corr.toggleHolding(category, itemName, id);
          },
          onRemoveCorrection: (id: string) => {
            if (lateral) {
              if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.removeCorrection(category, itemName, id, "L");
              else corr.removeCorrection(category, itemName, id, "R");
            } else corr.removeCorrection(category, itemName, id);
          },
        } : null;
        const row = (
          <div
            id={`cn-row-${nerve.id}-${i}`}
            className={cn(
              "flex items-stretch border-t border-border/40 transition-colors",
              match && "bg-yellow-100/60",
              corrProps?.isPriority && "bg-primary/[0.03]"
            )}
          >
            <div className="flex flex-1 items-center px-4 py-3 text-xs font-medium text-foreground/75">
              {line}
            </div>
            <div className="flex w-24 shrink-0 items-center justify-center border-l border-border/50 bg-muted/30 px-3 py-3">
              {lateral ? (
                <SideSplit
                  lKey={cranialSideKey(nerve.id, i, "L")}
                  rKey={cranialSideKey(nerve.id, i, "R")}
                  activeSide={activeSide}
                  checked={checked}
                  onToggle={onToggle}
                  itemTitle={`mark ${line} showing`}
                />
              ) : (
                <MarkButton
                  marked={!!checked[cranialStimKey(nerve.id, i)]}
                  active={!!nerveInhibited}
                  onClick={() => onToggle(cranialStimKey(nerve.id, i))}
                  title={`${line} — click to mark showing`}
                />
              )}
            </div>
          </div>
        );
        return corrProps ? <PathwayRow key={i} itemName={itemName} {...corrProps}>{row}</PathwayRow> : <React.Fragment key={i}>{row}</React.Fragment>;
      })}
    </div>
  );
};

const toneIcon = (state?: MuscleGridState, className?: string) => {
  if (state === "Hypotonic") return <ArrowDown size={18} className={className} />;
  if (state === "Inhibited") return <StimXMark className={className} />;
  if (state === "Hypertonic") return <ArrowUp size={18} className={className} />;
  return null;
};

const MuscleMarkButton = ({
  keyName: _keyName,
  state,
  title,
  onClick,
}: {
  keyName: string;
  state?: MuscleGridState;
  title: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={!!state}
    title={title}
    className={cn(
      "relative flex h-11 w-11 items-center justify-center rounded-lg border-2 transition-all cursor-pointer active:scale-95 touch-manipulation [.touch-mode_&]:h-14 [.touch-mode_&]:w-14",
      state === "Hypotonic" && "border-sky-500/70 bg-sky-500/15 text-sky-700",
      state === "Inhibited" && "border-rose-500/60 bg-rose-500/15 text-rose-700",
      state === "Hypertonic" && "border-amber-500/70 bg-amber-100/80 text-amber-700",
      !state && "border-border text-muted-foreground hover:border-sky-500/40 hover:bg-sky-500/5"
    )}
  >
    {toneIcon(state, "w-6 h-6")}
  </button>
);

const MuscleSideSplit = ({
  lKey,
  rKey,
  stateL,
  stateR,
  onToggle,
  itemTitle,
}: {
  lKey: string;
  rKey: string;
  stateL?: MuscleGridState;
  stateR?: MuscleGridState;
  onToggle: (key: string) => void;
  itemTitle: string;
}) => (
  <div className="flex overflow-hidden rounded-lg border-2 border-border">
    {([
      ["L", lKey, stateL],
      ["R", rKey, stateR],
    ] as const).map(([side, key, state], i) => (
      <button
        key={side}
        type="button"
        onClick={() => onToggle(key)}
        aria-pressed={!!state}
        title={`${side} — ${itemTitle}`}
        className={cn(
          "relative flex h-11 w-12 items-center justify-center transition-colors cursor-pointer active:scale-95 touch-manipulation [.touch-mode_&]:h-14 [.touch-mode_&]:w-14",
          i === 0 && "border-r border-border",
          state === "Hypotonic" && "bg-sky-500/15 text-sky-700",
          state === "Inhibited" && "bg-rose-500/15 text-rose-700",
          state === "Hypertonic" && "bg-amber-100/80 text-amber-700",
          !state && "text-muted-foreground hover:bg-muted"
        )}
      >
        {toneIcon(state, "w-5 h-5") || <span className="text-sm font-semibold">{side}</span>}
      </button>
    ))}
  </div>
);

const MuscleRow = ({
  name,
  midline,
  group,
  checked,
  onToggle,
  query,
  corr,
}: {
  name: string;
  midline: boolean;
  group: string;
  checked: Record<string, MuscleGridState>;
  onToggle: (key: string) => void;
  query: string;
  corr?: PathwayReflexStimGridBoardProps["corr"];
}) => {
  const info = getMuscleInfo(name);
  const match = muscleMatches({ name, midline, group }, query);
  const itemName = name;
  const category = "muscles";
  const corrProps = corr ? {
    corrections: midline ? corr.getCorrections(category, itemName) : [...corr.getCorrections(category, itemName, "L"), ...corr.getCorrections(category, itemName, "R")],
    isPriority: midline ? corr.isPriority(category, itemName) : (corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R")),
    onTogglePriority: () => {
      if (midline) corr.togglePriority(category, itemName);
      else {
        const next = !(corr.isPriority(category, itemName, "L") || corr.isPriority(category, itemName, "R"));
        corr.setPriorityTier(category, itemName, "L", next ? "priority" : null);
        corr.setPriorityTier(category, itemName, "R", next ? "priority" : null);
      }
    },
    priorityTier: priorityTierFor(corr, category, itemName, midline ? undefined : ["L", "R"]),
    onSetPriorityTier: (tier: FindingPriority | null) => {
      if (midline) corr.setPriorityTier(category, itemName, undefined, tier);
      else corr.setPriorityTierForSides(category, itemName, ["L", "R"], tier);
    },
    onAddCorrection: (c: ItemCorrection) => corr.addCorrection(category, itemName, c, midline ? undefined : "L"),
    onToggleHolding: (id: string) => {
      if (midline) corr.toggleHolding(category, itemName, id);
      else if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.toggleHolding(category, itemName, id, "L");
      else corr.toggleHolding(category, itemName, id, "R");
    },
    onRemoveCorrection: (id: string) => {
      if (midline) corr.removeCorrection(category, itemName, id);
      else if (corr.getCorrections(category, itemName, "L").some((c)=>c.id===id)) corr.removeCorrection(category, itemName, id, "L");
      else corr.removeCorrection(category, itemName, id, "R");
    },
  } : null;
  const row = (
    <div
      id={`mus-row-${name}`}
      className={cn(
        "flex items-stretch border-t border-border/50 transition-colors",
        match && "bg-yellow-100/60",
        corrProps?.isPriority && "bg-primary/[0.03]"
      )}
    >
      <div className="flex w-72 shrink-0 items-center border-r border-border/50 bg-muted/30 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{name}</p>
          <p className="text-xs text-muted-foreground/60">{info.meridian}</p>
        </div>
      </div>
      <div className="flex flex-1 items-center px-4 py-3 text-xs font-medium text-foreground/75">
        {info.testingPosition || info.description || "Standard muscle test"}
      </div>
      <div className="flex w-24 shrink-0 items-center justify-center border-l border-border/50 bg-muted/30 px-3 py-3">
        {midline ? (
          <MuscleMarkButton
            keyName={muscleMidlineKey(name)}
            state={checked[muscleMidlineKey(name)]}
            title={`${name} — tap to cycle Normotonic → Hypotonic → Inhibited`}
            onClick={() => onToggle(muscleMidlineKey(name))}
          />
        ) : (
          <MuscleSideSplit
            lKey={muscleSideKey(name, "L")}
            rKey={muscleSideKey(name, "R")}
            stateL={checked[muscleSideKey(name, "L")]}
            stateR={checked[muscleSideKey(name, "R")]}
            onToggle={onToggle}
            itemTitle={`${name} — tap to cycle Normotonic → Hypotonic → Inhibited`}
          />
        )}
      </div>
    </div>
  );
  return corrProps ? <PathwayRow itemName={itemName} {...corrProps}>{row}</PathwayRow> : row;
};

export function PathwayReflexStimGridBoard({
  checked,
  onToggle,
  query,
  activeTab,
  muscleState = {},
  onMuscleToggle,
  showOnlyInhibited = false,
  corr,
}: PathwayReflexStimGridBoardProps) {
  const muscleToggle = onMuscleToggle ?? onToggle;
  return (
    <div className="bg-card">
      {activeTab === "reflexes" && (
        <section id="primitive-reflexes" className="scroll-mt-4">
          <SectionHeader>Primitive Reflexes</SectionHeader>
          <ColumnHeader cellLabel="Mark" />
          {PRIMITIVE_TRACKS.map((track) => {
            const filteredReflexes = showOnlyInhibited
              ? track.reflexes.filter((reflex) => {
                  const keys = reflex.lateralized
                    ? [primitiveSideKey(reflex, "L"), primitiveSideKey(reflex, "R")]
                    : reflex.stims?.length
                      ? reflex.stims.map((_, i) => primitiveStimKeyAt(reflex, i))
                      : [primitiveStimKey(reflex)];
                  return keys.some((k) => checked[k]);
                })
              : track.reflexes;
            if (showOnlyInhibited && filteredReflexes.length === 0) return null;
            return (
              <div key={track.title}>
                <div className="flex items-center gap-2 bg-muted/40 px-4 py-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full", track.color)} />
                  <p className="text-xs font-medium text-muted-foreground">
                    {track.title}
                  </p>
                </div>
                {filteredReflexes.map((reflex) => (
                  <ReflexRow
                    key={reflex.id}
                    reflex={reflex}
                    checked={checked}
                    onToggle={onToggle}
                    query={query}
                    corr={corr}
                  />
                ))}
              </div>
            );
          })}
        </section>
      )}

      {activeTab === "nerves" && (
        <section id="cranial-nerves" className="scroll-mt-4">
          <SectionHeader>Cranial Nerves</SectionHeader>
          <ColumnHeader cellLabel="Mark" />
          {NERVE_GROUPS.map((group) => {
            const filteredNerves = showOnlyInhibited
              ? group.items.filter((nerve) => {
                  return nerveStimEntries(nerve).some(({ index: i }) => {
                    const keys = isLateralStim(nerve.id, i)
                      ? [cranialSideKey(nerve.id, i, "L"), cranialSideKey(nerve.id, i, "R")]
                      : [cranialStimKey(nerve.id, i)];
                    return keys.some((k) => checked[k]);
                  });
                })
              : group.items;
            if (showOnlyInhibited && filteredNerves.length === 0) return null;
            return (
              <div key={group.label}>
                <div className="flex items-center gap-2 bg-muted/40 px-4 py-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full", NUCLEI_COLORS[group.label])} />
                  <p className="text-xs font-medium text-muted-foreground">
                    {group.label} Nuclei
                  </p>
                </div>
                {filteredNerves.map((nerve) => (
                  <NerveBlock
                    key={nerve.id}
                    nerve={nerve}
                    checked={checked}
                    onToggle={onToggle}
                    query={query}
                    corr={corr}
                  />
                ))}
              </div>
            );
          })}
        </section>
      )}

      {activeTab === "muscles" && (
        <section id="intrinsic-muscles" className="scroll-mt-4">
          <SectionHeader>Intrinsic Muscles</SectionHeader>
          <ColumnHeader cellLabel="Tone" />
          {INTRINSIC_GRID_MUSCLES.reduce<{ group: string; muscles: typeof INTRINSIC_GRID_MUSCLES }[]>(
            (acc, m) => {
              let g = acc.find((x) => x.group === m.group);
              if (!g) {
                g = { group: m.group, muscles: [] };
                acc.push(g);
              }
              g.muscles.push(m);
              return acc;
            },
            []
          ).map(({ group, muscles }) => {
            const filteredMuscles = showOnlyInhibited
              ? muscles.filter((m) => {
                  const midline = muscleMidlineKey(m.name);
                  const left = muscleSideKey(m.name, "L");
                  const right = muscleSideKey(m.name, "R");
                  const state = muscleState[midline] ?? muscleState[left] ?? muscleState[right];
                  return state === "Inhibited" || state === "Hypertonic";
                })
              : muscles;
            if (showOnlyInhibited && filteredMuscles.length === 0) return null;
            return (
              <div key={group}>
                <div className="flex items-center gap-2 bg-muted/40 px-4 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-chart-primary" />
                  <p className="text-xs font-medium text-muted-foreground">
                    {group}
                  </p>
                </div>
                {filteredMuscles.map((m) => (
                  <MuscleRow
                    key={m.name}
                    name={m.name}
                    midline={m.midline}
                    group={m.group}
                    checked={muscleState}
                    onToggle={muscleToggle}
                    query={query}
                    corr={corr}
                  />
                ))}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

export default PathwayReflexStimGridBoard;
