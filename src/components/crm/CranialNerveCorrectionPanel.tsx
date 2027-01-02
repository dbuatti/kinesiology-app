import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import PriorityTierControl from "@/components/crm/PriorityTierControl";
import type { FindingPriority } from "@/components/crm/v2/v2-utils";
import { cn } from "@/lib/utils";
import { showError, showSuccess } from "@/utils/toast";
import { PATHWAY_DIRECTION } from "@/lib/pathway-direction";
import { ReflexCorrectionModal } from "@/components/crm/reflex-corrections/ReflexCorrectionModal";
import {
  CORRECTION_OPTIONS,
  PATHWAY_SHORT_LABEL,
  type CorrectionDirection,
  type CorrectionPathway,
  type ItemCorrection,
} from "@/components/crm/reflex-corrections/types";
import { correctionSummary } from "@/lib/corrections";
import {
  rowToDailyForm,
  type CranialDailyLogRow,
  type DailyStatusField,
} from "@/lib/cranial-challenge";
import {
  CRANIAL_FIELD_META,
  deriveInhibitedPathways,
  saveCranialChallengeState,
  type CranialChallengeStateRow,
  type CranialPathwayKey,
  type SavedCranialCorrection,
  setCranialPriorityTier,
} from "@/lib/cranial-corrections";

const formatLogDate = (date: string) => {
  try {
    return format(parseISO(date), "EEE d MMM yyyy");
  } catch {
    return date;
  }
};

const stimFieldsOf = (pathway: { fields: DailyStatusField[] }) =>
  pathway.fields.filter((field) => CRANIAL_FIELD_META[field].kind === "stim");

interface CorrectionModalState {
  direction: CorrectionDirection;
  pathway: CorrectionPathway;
  correction?: ItemCorrection;
  pathwayKey: CranialPathwayKey;
  pathwayName: string;
}

interface Props {
  userId: string;
  logDate: string;
  log: CranialDailyLogRow | null;
  state?: CranialChallengeStateRow;
  isToday: boolean;
  dirty?: boolean;
  onStateChange: (row: CranialChallengeStateRow) => void;
  onOpenDailyLog: () => void;
}

export function CranialNerveCorrectionPanel({
  userId,
  logDate,
  log,
  state,
  isToday,
  dirty = false,
  onStateChange,
  onOpenDailyLog,
}: Props) {
  const [selectedPathwayKey, setSelectedPathwayKey] = useState<CranialPathwayKey | null>(null);
  const [modal, setModal] = useState<CorrectionModalState | null>(null);
  const [savingPriority, setSavingPriority] = useState(false);
  const [clearingKey, setClearingKey] = useState<string | null>(null);
  const [savingCorrection, setSavingCorrection] = useState(false);

  useEffect(() => {
    setSelectedPathwayKey(null);
  }, [logDate]);

  const selectedForm = useMemo(
    () => (log ? rowToDailyForm(log) : null),
    [log],
  );
  const inhibited = useMemo(
    () => (selectedForm ? deriveInhibitedPathways(selectedForm) : []),
    [selectedForm],
  );
  const activeKey = useMemo<CranialPathwayKey | null>(() => {
    if (selectedPathwayKey && inhibited.some((pathway) => pathway.key === selectedPathwayKey)) {
      return selectedPathwayKey;
    }
    return inhibited[0]?.key ?? null;
  }, [inhibited, selectedPathwayKey]);
  const activePathway = inhibited.find((pathway) => pathway.key === activeKey) ?? null;
  const priorities = state?.priorities ?? {};
  const activeTier: FindingPriority | null = activeKey ? priorities[activeKey] ?? null : null;
  const selectedCorrections = (state?.corrections ?? []).filter(
    (saved) => saved.pathway_key === activeKey,
  );
  const clearedFields = useMemo(() => state?.cleared_fields ?? [], [state?.cleared_fields]);
  const clearedSet = useMemo(() => new Set<DailyStatusField>(clearedFields), [clearedFields]);

  const setPriorityTier = async (nextTier: FindingPriority | null) => {
    if (!activeKey || !activePathway) return;
    setSavingPriority(true);
    try {
      const next = setCranialPriorityTier(priorities, activeKey, nextTier);
      const updated = await saveCranialChallengeState(userId, logDate, { priorities: next });
      onStateChange(updated);
      showSuccess(
        nextTier === "primary"
          ? `${activePathway.displayName} marked primary priority.`
          : nextTier === "priority"
            ? `${activePathway.displayName} marked priority.`
            : "Priority cleared.",
      );
    } catch (err: any) {
      console.error("Error saving priority:", err);
      showError(err?.message || "Couldn't save the priority.");
    } finally {
      setSavingPriority(false);
    }
  };

  const openNewCorrection = (direction: CorrectionDirection, pathway: CorrectionPathway) => {
    if (!activeKey || !activePathway) return;
    setModal({
      direction,
      pathway,
      pathwayKey: activeKey,
      pathwayName: activePathway.displayName,
    });
  };

  const openEditCorrection = (saved: SavedCranialCorrection) => {
    setModal({
      direction: saved.correction.direction,
      pathway: saved.correction.pathway,
      correction: saved.correction,
      pathwayKey: saved.pathway_key,
      pathwayName: saved.pathway_name,
    });
  };

  const handleApplyCorrection = async (correction: ItemCorrection) => {
    if (!modal) return;
    setSavingCorrection(true);
    try {
      const existing = state?.corrections ?? [];
      const saved: SavedCranialCorrection = {
        id: correction.id,
        pathway_key: modal.pathwayKey,
        pathway_name: modal.pathwayName,
        // In the self-practice challenge, "clear" is tracked separately in
        // cleared_fields (after recheck). The correction itself is Applied or
        // Planned — it should not imply the pathway is clear on save.
        correction: { ...correction, holding: false },
      };
      const next = existing.some((item) => item.id === correction.id)
        ? existing.map((item) => (item.id === correction.id ? saved : item))
        : [...existing, saved];
      const updated = await saveCranialChallengeState(userId, logDate, {
        corrections: next,
        cleared_fields: clearedFields,
      });
      onStateChange(updated);
      showSuccess("Correction saved.");
    } catch (err: any) {
      console.error("Error saving correction:", err);
      showError(err?.message || "Couldn't save the correction.");
    } finally {
      setSavingCorrection(false);
    }
  };

  const removeCorrection = async (savedId: string) => {
    try {
      const existing = state?.corrections ?? [];
      const updated = await saveCranialChallengeState(userId, logDate, {
        corrections: existing.filter((item) => item.id !== savedId),
        cleared_fields: clearedFields,
      });
      onStateChange(updated);
      showSuccess("Correction removed.");
    } catch (err: any) {
      console.error("Error removing correction:", err);
      showError(err?.message || "Couldn't remove the correction.");
    }
  };

  const setFieldsCleared = async (fields: DailyStatusField[], clear: boolean) => {
    if (fields.length === 0) return;
    const clearingId = `${fields.join(",")}:${clear}`;
    setClearingKey(clearingId);
    try {
      const next = new Set<DailyStatusField>(clearedFields);
      fields.forEach((field) => {
        if (clear) next.add(field);
        else next.delete(field);
      });
      const updatedState = await saveCranialChallengeState(userId, logDate, {
        corrections: state?.corrections ?? [],
        cleared_fields: Array.from(next),
      });
      onStateChange(updatedState);
      showSuccess(
        clear
          ? fields.length > 1
            ? "Pathway marked cleared after correction."
            : "Marked cleared after correction."
          : "Cleared mark removed.",
      );
    } catch (err: any) {
      console.error("Error saving cleared status:", err);
      showError(err?.message || "Couldn't save the cleared status.");
    } finally {
      setClearingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-primary-strong">
              {isToday ? "Correcting today's log" : "Correcting current log"}
            </span>
            <span className="text-[13px] font-semibold text-foreground">{formatLogDate(logDate)}</span>
          </div>
          <p className="mt-1 text-[12px] text-muted-foreground">
            This corrections tab uses only the saved daily log for this date — it never pulls from other days.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onOpenDailyLog} className="h-11 md:h-8">
          Open daily log
        </Button>
      </div>

      {dirty && (
        <div className="border-l-2 border-amber-500/60 pl-3 text-[12px] text-muted-foreground">
          You have unsaved changes in the Daily log. Save the daily log first so corrections use the latest statuses.
        </div>
      )}

      {!log ? (
        <div className="text-[12px] text-muted-foreground">
          No saved daily log for {formatLogDate(logDate)} yet. Save the Daily log for this date first; corrections only use that saved log.
        </div>
      ) : inhibited.length === 0 ? (
        <div className="text-[12px] text-muted-foreground">
          No inhibited nerves in the {formatLogDate(logDate)} log. Everything recorded there is clear.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="w-full max-w-md space-y-1.5">
              <label htmlFor="cranial-inhibited-pathway" className="text-[11px] font-medium text-muted-foreground">
                Inhibited cranial nerve
              </label>
              <select
                id="cranial-inhibited-pathway"
                value={activeKey ?? ""}
                onChange={(event) => setSelectedPathwayKey(event.target.value as CranialPathwayKey)}
                className="h-11 w-full rounded-lg border border-border bg-card px-3 text-[16px] md:h-9 md:text-[13px] text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
              >
                {inhibited.map((pathway) => (
                  <option key={pathway.key} value={pathway.key}>
                    {pathway.displayName}
                    {priorities[pathway.key] === "primary"
                      ? " · primary priority"
                      : priorities[pathway.key] === "priority"
                        ? " · priority"
                        : ""}
                    {pathway.fields.every((field) => clearedSet.has(field)) ? " · cleared" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Priority level</p>
              <div className={cn("flex items-center gap-2", savingPriority && "pointer-events-none opacity-60")}>
                <PriorityTierControl
                  value={activeTier}
                  onChange={(next) => void setPriorityTier(next)}
                  label={`Priority level for ${activePathway?.displayName ?? "selected nerve"}`}
                />
                {savingPriority && <Loader2 size={14} className="animate-spin text-muted-foreground" />}
              </div>
            </div>
          </div>

          {activePathway && (() => {
            const stimFields = stimFieldsOf(activePathway);
            const reflexFields = activePathway.fields.filter((field) => CRANIAL_FIELD_META[field].kind === "reflex");
            const nerveCleared = reflexFields.length > 0
              ? reflexFields.every((field) => clearedSet.has(field))
              : clearedSet.has(activePathway.fields[0]);
            return (
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-foreground">
                    {activePathway.displayName}
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                        nerveCleared
                          ? "border-cleared/25 bg-cleared/10 text-cleared"
                          : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
                      )}
                    >
                      {nerveCleared ? "Cleared after correction" : "Inhibited"}
                    </span>
                    {activeTier && (
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                          activeTier === "primary"
                            ? "border-gold/40 bg-gold/15 text-gold-strong"
                            : "border-primary/30 bg-primary/10 text-primary-strong",
                        )}
                      >
                        {activeTier === "primary" ? "Primary priority" : "Priority"}
                      </span>
                    )}
                  </h3>
                  <span className="text-[11px] text-muted-foreground">
                    {stimFields.length} stim {stimFields.length === 1 ? "marker" : "markers"}
                  </span>
                </div>
                {stimFields.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Stim markers — information on the nerve
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {stimFields.map((field) => {
                        const cleared = clearedSet.has(field);
                        return (
                          <span
                            key={field}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                              cleared
                                ? "border-cleared/25 bg-cleared/10 text-cleared"
                                : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
                            )}
                          >
                            {CRANIAL_FIELD_META[field].label}
                            {cleared && <span className="font-semibold">· cleared</span>}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="space-y-3 border-t border-border pt-4">
            <div>
              <h3 className="text-[13px] font-semibold text-foreground">Afferent or efferent correction</h3>
              <p className="text-[13px] text-muted-foreground md:text-[12px]">
                Choose a direction and correction pathway to open the correction form. It saves against {activePathway?.displayName}.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {CORRECTION_OPTIONS.map((group) => {
                const direction = PATHWAY_DIRECTION[group.direction];
                const Icon = direction.Icon;
                return (
                  <div key={group.direction} className="space-y-2">
                    <p className={cn("flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]", direction.strong)}>
                      <Icon size={13} /> {group.section}
                    </p>
                    <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
                      {group.items.map((item) => (
                        <Button
                          key={item.pathway}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-11 md:h-8"
                          onClick={() => openNewCorrection(group.direction, item.pathway)}
                          disabled={!activeKey || savingCorrection}
                        >
                          {item.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {activeKey && (
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-foreground">
                  Saved corrections — {activePathway?.displayName}
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  {selectedCorrections.length} saved
                </span>
              </div>
              {selectedCorrections.length === 0 ? (
                <p className="text-[13px] text-muted-foreground md:text-[12px]">
                  No correction saved for this nerve yet.
                </p>
              ) : (
                <div className="divide-y divide-border/60">
                  {selectedCorrections.map((saved) => {
                    const correction = saved.correction;
                    const direction = PATHWAY_DIRECTION[correction.direction];
                    const Icon = direction.Icon;
                    const summary = correctionSummary({
                      ...correction,
                      finding: saved.pathway_name,
                      source: "item",
                    } as any);
                    return (
                      <div key={saved.id} className="flex items-start justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className={cn("flex flex-wrap items-center gap-1.5 text-[12px] font-medium", direction.strong)}>
                            <Icon size={12} />
                            {PATHWAY_SHORT_LABEL[correction.pathway]}
                            <span className="font-normal text-muted-foreground">· {correction.direction}</span>
                            {correction.applied === false ? (
                              <span className="rounded-full border border-dashed border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                Planned
                              </span>
                            ) : (
                              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary-strong">
                                Applied
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                            {summary}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 px-3 text-[13px] md:h-7 md:px-2 md:text-[11px]"
                            onClick={() => openEditCorrection(saved)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 px-3 text-[13px] md:h-7 md:px-2 md:text-[11px] text-muted-foreground hover:text-destructive"
                            onClick={() => removeCorrection(saved.id)}
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="space-y-3 border-t border-border pt-4">
            <div>
              <h3 className="text-[13px] font-semibold text-foreground">
                Recheck inhibited cranial nerves &amp; stim markers
              </h3>
              <p className="text-[13px] text-muted-foreground md:text-[12px]">
                The cranial nerve is the inhibited pathway. Clearing the nerve records that it integrated; stim markers are information on the nerve and can be cleared too. Original inhibition stays in the daily log for pattern tracking.
              </p>
            </div>
            <div className="space-y-4">
              {inhibited.map((pathway) => {
                const allCleared = pathway.fields.every((field) => clearedSet.has(field));
                const anyCleared = pathway.fields.some((field) => clearedSet.has(field));
                const stimFields = stimFieldsOf(pathway);
                const pathwayClearingId = `${pathway.fields.join(",")}:${!allCleared}`;
                const renderStimRow = (field: DailyStatusField) => {
                  const cleared = clearedSet.has(field);
                  const clearingId = `${field}:${!cleared}`;
                  return (
                    <div
                      key={field}
                      className="flex items-center justify-between gap-3 border-b border-border/50 py-1.5 pl-3 last:border-b-0"
                    >
                      <span className={cn("text-[12px]", cleared ? "text-cleared" : "text-muted-foreground")}>
                        {CRANIAL_FIELD_META[field].label}
                        {cleared && <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-[0.06em]">cleared</span>}
                      </span>
                      <Button
                        type="button"
                        variant={cleared ? "secondary" : "ghost"}
                        size="sm"
                        className={cn("h-11 px-3 text-[13px] md:h-7 md:px-2 md:text-[11px]", cleared && "text-cleared")}
                        disabled={clearingKey !== null}
                        onClick={() => setFieldsCleared([field], !cleared)}
                      >
                        {clearingKey === clearingId ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Check size={12} />
                        )}
                        {cleared ? "Cleared · undo" : "Mark stim clear"}
                      </Button>
                    </div>
                  );
                };
                return (
                  <div key={pathway.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 border-b border-border pb-1.5">
                      <p className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-foreground">
                        {pathway.displayName}
                        <span
                          className={cn(
                            "rounded-full border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
                            allCleared
                              ? "border-cleared/25 bg-cleared/10 text-cleared"
                              : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
                          )}
                        >
                          {allCleared ? "Cleared" : "Inhibited"}
                        </span>
                        {priorities[pathway.key] && (
                          <span
                            className={cn(
                              "text-[10px] font-medium uppercase tracking-[0.08em]",
                              priorities[pathway.key] === "primary"
                                ? "text-gold-strong"
                                : "text-primary-strong",
                            )}
                          >
                            {priorities[pathway.key] === "primary" ? "Primary priority" : "Priority"}
                          </span>
                        )}
                        {anyCleared && !allCleared && (
                          <span className="text-[10px] font-medium text-cleared">Partly cleared</span>
                        )}
                      </p>
                      <Button
                        type="button"
                        variant={allCleared ? "secondary" : "outline"}
                        size="sm"
                        className={cn("h-11 px-3 text-[13px] md:h-7 md:px-2 md:text-[11px]", allCleared && "text-cleared")}
                        disabled={clearingKey !== null}
                        onClick={() => setFieldsCleared(pathway.fields, !allCleared)}
                      >
                        {clearingKey === pathwayClearingId ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Check size={12} />
                        )}
                        {allCleared ? "Undo clear" : "Mark nerve clear"}
                      </Button>
                    </div>
                    {stimFields.length > 0 && (
                      <div className="space-y-0.5">
                        <p className="pl-3 pt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">
                          Stim markers — information on the nerve
                        </p>
                        {stimFields.map((field) => renderStimRow(field))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modal && (
        <ReflexCorrectionModal
          open={Boolean(modal)}
          onOpenChange={(open) => { if (!open) setModal(null); }}
          itemName={modal.pathwayName}
          direction={modal.direction}
          pathway={modal.pathway}
          isPriority={Boolean(priorities[modal.pathwayKey])}
          priorityTier={priorities[modal.pathwayKey] ?? null}
          correction={modal.correction}
          onApply={handleApplyCorrection}
        />
      )}
    </div>
  );
}

export default CranialNerveCorrectionPanel;
