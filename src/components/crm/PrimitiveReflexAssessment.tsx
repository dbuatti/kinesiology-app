
import { useState, useEffect, useMemo, useRef } from "react";
import { PRIMITIVE_REFLEXES, PrimitiveReflex } from "@/data/primitive-reflex-data";
import { usePrimitiveReflexTests } from "@/hooks/usePrimitiveReflexTests";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Zap,
  Loader2,
  Activity,
  Search,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  Brain,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { safeParse } from "@/utils/safe-json";
import { PrimitiveReflexTest } from "@/types/crm";
import StimResultsSummary from "@/components/crm/StimResultsSummary";
import { PathwayRow } from "@/components/crm/reflex-corrections/PathwayRow";
import { useItemCorrections } from "@/components/crm/reflex-corrections/useItemCorrections";
import type { FindingPriority } from "@/components/crm/v2/v2-utils";

function HighlightPattern({ text }: { text: string }) {
  const parts = text.split(/(flexors|extensors|flexor|extensor)/gi);
  return (
    <>
      {parts.map((part, i) => {
        const lower = part.toLowerCase();
        if (lower === 'flexors' || lower === 'flexor') {
          return <span key={i} className="font-semibold text-primary">{part}</span>;
        }
        if (lower === 'extensors' || lower === 'extensor') {
          return <span key={i} className="font-semibold text-warning-strong">{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

interface ReflexTestItemProps {
  reflex: PrimitiveReflex;
  test: Partial<PrimitiveReflexTest>;
  statusL?: 'Clear' | 'Inhibited';
  statusR?: 'Clear' | 'Inhibited';
  statusMidline?: 'Clear' | 'Inhibited';
  isLateralized: boolean;
  images: { primary: string | null, secondary: string | null } | undefined;
  compact?: boolean;
  priorityTier?: FindingPriority | null;
  onSetPriorityTier?: (tier: FindingPriority | null) => void;
  onUpdate: (reflexId: string, updates: Partial<PrimitiveReflexTest>, side?: 'L' | 'R', reflexName?: string) => Promise<void>;
}

const ReflexTestItem = ({ reflex, test, statusL, statusR, statusMidline, isLateralized, images, compact, priorityTier = null, onSetPriorityTier, onUpdate }: ReflexTestItemProps) => {
  const [localNotes, setLocalNotes] = useState(test.notes || "");
  const [showDetails, setShowDetails] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (test.notes !== undefined && test.notes !== localNotes) {
      setLocalNotes(test.notes || "");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [test.notes]);

  const handleNotesChange = (val: string) => {
    setLocalNotes(val);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      onUpdate(reflex.id, { notes: val });
    }, 1000);
  };

  const handleClear = async () => {
    await onUpdate(
      reflex.id,
      {
        is_inhibited: false,
        stim_results: {},
        is_priority: false,
        is_primary_priority: false,
      },
      isLateralized ? 'L' : undefined,
      reflex.name,
    );
    onSetPriorityTier?.(null);
  };

  const handleBilateralToggle = async (checked: boolean) => {
    await onUpdate(reflex.id, { is_inhibited: checked }, 'L', reflex.name);
    await onUpdate(reflex.id, { is_inhibited: checked }, 'R', reflex.name);
  };

  const isAnyInhibited = statusL === 'Inhibited' || statusR === 'Inhibited' || statusMidline === 'Inhibited' || test.is_inhibited;
  const isBilateral = statusL === 'Inhibited' && statusR === 'Inhibited';

  return (
    <section className={cn(
      "rounded-xl border transition-all",
      compact ? "p-2 space-y-1" : "p-3 space-y-2",
      priorityTier === "primary" ? "bg-gold/[0.06] border-gold/35" :
      priorityTier === "priority" ? "bg-primary/[0.04] border-primary/20" :
      !isAnyInhibited && (statusL === 'Clear' || statusR === 'Clear' || statusMidline === 'Clear') ? "bg-success/[0.04] border-success/20" :
      "border-border bg-card"
    )}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-foreground truncate">
              {reflex.name}
            </h2>
            {reflex.isBoss && (
              <Badge className="bg-primary/10 text-primary-strong border-primary/30 font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full gap-1">
                <Crown size={8} /> Boss
              </Badge>
            )}
            {reflex.track && (
              <Badge variant="outline" className="border-border text-muted-foreground font-medium text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full">
                Track {reflex.track}
              </Badge>
            )}
            <span className="text-xs font-medium text-muted-foreground hidden sm:inline">
              {reflex.category} • {reflex.developmentalWindow}
            </span>
            {!isAnyInhibited && (statusL === 'Clear' || statusR === 'Clear' || statusMidline === 'Clear') && (
              <Badge className="bg-success/10 text-success-strong border-none font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full">
                <CheckCircle2 size={8} className="mr-1" /> Clear
              </Badge>
            )}
          </div>
          
          {!compact && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] leading-tight">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Zap size={10} className="text-primary shrink-0" />
                <span className="font-medium">{reflex.stimulus}</span>
              </div>
              <div className="flex items-center gap-1 text-destructive/70 font-medium">
                <Activity size={10} className="shrink-0" />
                <span className=""><HighlightPattern text={reflex.inhibitionPattern} /></span>
              </div>
            </div>
          )}
        </div>

        {!compact && (
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {images?.primary && (
              <div className="h-8 w-12 rounded border border-border overflow-hidden bg-muted">
                <img loading="lazy" decoding="async" src={images.primary} alt="P" className="w-full h-full object-cover opacity-80" />
              </div>
            )}
            {images?.secondary && (
              <div className="h-8 w-12 rounded border border-border overflow-hidden bg-muted">
                <img loading="lazy" decoding="async" src={images.secondary} alt="S" className="w-full h-full object-cover opacity-80" />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-3 border-r border-border pr-3">
            {isLateralized ? (
              <>
                <div className="flex items-center gap-1">
                  <Checkbox 
                    id={`inhib-l-${reflex.id}`}
                    checked={statusL === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate(reflex.id, { is_inhibited: !!checked }, 'L', reflex.name)}
                    className="h-3.5 w-3.5 border-border rounded-sm"
                  />
                  <label htmlFor={`inhib-l-${reflex.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                    L
                  </label>
                </div>
                <div className="flex items-center gap-1">
                  <Checkbox 
                    id={`inhib-r-${reflex.id}`}
                    checked={statusR === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate(reflex.id, { is_inhibited: !!checked }, 'R', reflex.name)}
                    className="h-3.5 w-3.5 border-border rounded-sm"
                  />
                  <label htmlFor={`inhib-r-${reflex.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                    R
                  </label>
                </div>
                <div className="flex items-center gap-1 ml-1">
                  <Checkbox 
                    id={`inhib-both-${reflex.id}`}
                    checked={isBilateral}
                    onCheckedChange={(checked) => handleBilateralToggle(!!checked)}
                    className="h-3.5 w-3.5 border-primary rounded-sm data-[state=checked]:bg-primary"
                  />
                  <label htmlFor={`inhib-both-${reflex.id}`} className="text-[10px] font-medium uppercase tracking-[0.14em] cursor-pointer text-primary">
                    Both
                  </label>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-1">
                <Checkbox 
                  id={`inhib-mid-${reflex.id}`}
                  checked={statusMidline === 'Inhibited'}
                  onCheckedChange={(checked) => onUpdate(reflex.id, { is_inhibited: !!checked }, undefined, reflex.name)}
                  className="h-3.5 w-3.5 border-border rounded-sm"
                />
                <label htmlFor={`inhib-mid-${reflex.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                  Inhib
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <Checkbox 
              id={`priority-reflex-${reflex.id}`}
              checked={priorityTier === "priority" || priorityTier === "primary"}
              onCheckedChange={(checked) => onSetPriorityTier?.(checked ? "priority" : null)}
              className="h-3.5 w-3.5 border-border rounded-sm"
            />
            <label htmlFor={`priority-reflex-${reflex.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
              Priority
            </label>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => onSetPriorityTier?.(priorityTier === "primary" ? "priority" : "primary")}
            className={cn(
              "h-5 px-2 text-[10px] font-medium transition-all rounded-md",
              priorityTier === "primary" ? "bg-gold text-foreground dark:text-background" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {priorityTier === "primary" ? "Primary priority" : "Set 1°"}
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleClear}
            className="h-5 px-2 text-[10px] font-medium text-success hover:bg-muted rounded-md"
          >
            <CheckCircle2 size={10} className="mr-1" /> Clear
          </Button>
        </div>
      </div>

      <StimResultsSummary
        kind="reflex"
        reflexId={reflex.id}
        reflexName={reflex.name}
        stimResults={test.stim_results}
        className="mt-2 pt-2 border-t border-border/50"
      />

      {!compact && (
        <>
          <div className="mt-2 pt-2 border-t border-border/50 space-y-1">
            <textarea 
              value={localNotes}
              onChange={(e) => handleNotesChange(e.target.value)}
              className="w-full min-h-[40px] bg-muted/30 border-none rounded-lg p-2 text-xs font-medium focus:ring-1 focus:ring-primary transition-all resize-none"
              placeholder="Findings..."
            />
          </div>

          {(reflex.isBoss || reflex.bossTitle || reflex.relatedBrainAreas?.length || reflex.dysfunctionConsequences) && (
            <div className="mt-2 pt-2 border-t border-border/50">
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors print:hidden"
              >
                {showDetails ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                <Brain size={10} />
                Clinical Details
              </button>
              {showDetails && (
                <div className="mt-2 space-y-2 animate-in fade-in duration-200">
                  {reflex.bossTitle && (
                    <div className="p-2 bg-primary/5 rounded-lg border border-primary/10">
                      <span className="text-[10px] font-medium text-primary uppercase tracking-[0.14em]">{reflex.bossTitle}</span>
                    </div>
                  )}
                  {reflex.relatedBrainAreas && reflex.relatedBrainAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      <span className="text-xs font-medium text-muted-foreground self-center mr-1">Brain:</span>
                      {reflex.relatedBrainAreas.map(area => (
                        <Badge key={area} variant="outline" className="border-border text-muted-foreground font-medium text-[10px] px-2 py-0 rounded-full">
                          {area}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {reflex.dysfunctionConsequences && (
                    <div className="p-2 bg-destructive/5 rounded-lg border border-destructive/10">
                      <span className="text-[10px] font-medium text-destructive uppercase tracking-[0.14em] block mb-1">Dysfunction Consequences</span>
                      <p className="text-[10px] text-foreground/80 leading-relaxed">{reflex.dysfunctionConsequences}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export function PrimitiveReflexAssessment({ 
  appointmentId, 
  priorityPattern, 
  updatePriorityPattern,
  compactMode,
  saveField,
  onUpdate,
}: { 
  appointmentId: string;
  priorityPattern?: string | null;
  updatePriorityPattern?: (category: string, itemName: string, status: 'Clear' | 'Inhibited' | null, side?: 'L' | 'R') => Promise<void>;
  compactMode?: boolean;
  saveField?: (field: string, value: any) => Promise<void>;
  onUpdate?: () => void;
}) {
  const corrections = useItemCorrections(
    { priority_pattern: priorityPattern },
    saveField ?? (async () => {}),
    onUpdate ?? (() => {}),
  );
  const { tests, loading, updateTest } = usePrimitiveReflexTests(appointmentId, priorityPattern, updatePriorityPattern);
  const [showOnlyInhibited, setShowOnlyInhibited] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customImages, setCustomImages] = useState<Record<string, { primary: string | null, secondary: string | null }>>({});

  const pattern = useMemo(() => safeParse(priorityPattern, {} as any), [priorityPattern]);
  const reflexPattern = useMemo(() => pattern.primitiveReflexes || {}, [pattern]);

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase.from('brain_reflex_customizations').select('reflex_id, image_url, secondary_image_url').eq('user_id', user.id);
        const mapping: Record<string, { primary: string | null, secondary: string | null }> = {};
        data?.forEach(item => {
          mapping[item.reflex_id] = { primary: item.image_url, secondary: item.secondary_image_url };
        });
        setCustomImages(mapping);
      } catch (err) {
        console.error("Error fetching reflex images:", err);
      }
    };
    fetchImages();
  }, []);

  const sortedReflexes = useMemo(() => {
    return [...PRIMITIVE_REFLEXES]
      .filter(reflex => {
        const test = tests.find(t => t.reflex_id === reflex.id) || { is_inhibited: false };
        const matchesSearch = reflex.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             reflex.category.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesInhibited = showOnlyInhibited ? (test.is_inhibited || reflexPattern[`${reflex.name} (L)`] === 'Inhibited' || reflexPattern[`${reflex.name} (R)`] === 'Inhibited' || reflexPattern[reflex.name] === 'Inhibited') : true;
        return matchesSearch && matchesInhibited;
      })
      .sort((a, b) => {
        const testA = tests.find(t => t.reflex_id === a.id);
        const testB = tests.find(t => t.reflex_id === b.id);
        
        const isAnyInhibA = reflexPattern[`${a.name} (L)`] === 'Inhibited' || reflexPattern[`${a.name} (R)`] === 'Inhibited' || reflexPattern[a.name] === 'Inhibited' || testA?.is_inhibited;
        const isAnyInhibB = reflexPattern[`${b.name} (L)`] === 'Inhibited' || reflexPattern[`${b.name} (R)`] === 'Inhibited' || reflexPattern[b.name] === 'Inhibited' || testB?.is_inhibited;

        const isAnyClearA = reflexPattern[`${a.name} (L)`] === 'Clear' || reflexPattern[`${a.name} (R)`] === 'Clear' || reflexPattern[a.name] === 'Clear';
        const isAnyClearB = reflexPattern[`${b.name} (L)`] === 'Clear' || reflexPattern[`${b.name} (R)`] === 'Clear' || reflexPattern[b.name] === 'Clear';
        const tierA = a.isLateralized
          ? corrections.getPriorityTier("primitiveReflexes", a.name, "L") ?? corrections.getPriorityTier("primitiveReflexes", a.name, "R")
          : corrections.getPriorityTier("primitiveReflexes", a.name);
        const tierB = b.isLateralized
          ? corrections.getPriorityTier("primitiveReflexes", b.name, "L") ?? corrections.getPriorityTier("primitiveReflexes", b.name, "R")
          : corrections.getPriorityTier("primitiveReflexes", b.name);
        const scoreA = (tierA === "primary" ? 1000 : tierA === "priority" ? 500 : 0) + (isAnyInhibA ? 100 : 0) + (isAnyClearA ? -100 : 0);
        const scoreB = (tierB === "primary" ? 1000 : tierB === "priority" ? 500 : 0) + (isAnyInhibB ? 100 : 0) + (isAnyClearB ? -100 : 0);
        
        if (scoreA !== scoreB) return scoreB - scoreA;
        return PRIMITIVE_REFLEXES.indexOf(a) - PRIMITIVE_REFLEXES.indexOf(b);
      });
  }, [tests, searchQuery, showOnlyInhibited, reflexPattern, corrections]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-4">
        <Loader2 className="animate-spin text-primary" size={32} />
        <p className="text-xs font-medium text-muted-foreground">Loading Assessment...</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-muted/50 p-2 rounded-xl border border-border shadow-inner print:hidden mb-2">
        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-48">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder="Search..."
              className="pl-8 h-10 rounded-md border-border bg-card text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center space-x-2 px-3 border-l border-border">
            <Switch
              id="inhibited-filter-reflex"
              checked={showOnlyInhibited}
              onCheckedChange={setShowOnlyInhibited}
              className="data-[state=checked]:bg-destructive scale-[0.6]"
            />
            <Label htmlFor="inhibited-filter-reflex" className="text-xs font-medium cursor-pointer text-muted-foreground">
              Only Inhibited
            </Label>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-card border-border font-medium text-[10px] uppercase tracking-[0.14em] px-2 py-1 rounded-full">
            {PRIMITIVE_REFLEXES.filter((reflex) => {
              const test = tests.find((t) => t.reflex_id === reflex.id);
              return reflexPattern[`${reflex.name} (L)`] === 'Inhibited' ||
                reflexPattern[`${reflex.name} (R)`] === 'Inhibited' ||
                reflexPattern[reflex.name] === 'Inhibited' ||
                Boolean(test?.is_inhibited);
            }).length} Active
          </Badge>
        </div>
      </div>

      {(() => {
        const TRACKS = [
          { num: 1, label: 'Track 1 — Sagittal / Brainstem', desc: 'Moro → Startle → TLR → STNR → FPR' },
          { num: 2, label: 'Track 2 — Unilateral / Gait', desc: 'ATNR → Spinal Galant → Rooting → Palmar → Babinski' },
          { num: 3, label: 'Track 3 — Global Override', desc: 'Tendon Guard' },
        ];
        // Split TLR and STNR into Flexion/Extension variants
        const expandedReflexes = sortedReflexes.flatMap(r => {
          if (r.id === 'tlr') {
            return [
              { ...r, id: 'tlr-flexion', name: 'TLR (Flexion)' },
              { ...r, id: 'tlr-extension', name: 'TLR (Extension)' },
            ];
          }
          if (r.id === 'stnr') {
            return [
              { ...r, id: 'stnr-flexion', name: 'STNR (Flexion)' },
              { ...r, id: 'stnr-extension', name: 'STNR (Extension)' },
            ];
          }
          return [r];
        });
        const TRACK1_ORDER = ['moro', 'startle', 'tlr-flexion', 'tlr-extension', 'stnr-flexion', 'stnr-extension', 'fear-paralysis'];
        const trackGroups = TRACKS.map(t => ({
          ...t,
          reflexes: expandedReflexes
            .filter(r => r.track === t.num)
            .sort((a, b) => {
              if (t.num === 1) {
                const ai = TRACK1_ORDER.indexOf(a.id);
                const bi = TRACK1_ORDER.indexOf(b.id);
                if (ai === -1 && bi === -1) return 0;
                if (ai === -1) return 1;
                if (bi === -1) return -1;
                return ai - bi;
              }
              return 0;
            }),
        }));
        const noTrack = sortedReflexes.filter(r => !r.track);

        return (
          <>
            {trackGroups.map(group => (
              group.reflexes.length > 0 && (
                <div key={group.num} className="space-y-2">
                  <div className="flex items-center gap-3 px-1 py-1">
                    <div className={cn(
                      "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-semibold text-primary-foreground",
                      "bg-primary"
                    )}>
                      {group.num}
                    </div>
                    <div>
                      <h3 className="text-[10px] font-medium text-foreground uppercase tracking-[0.14em]">{group.label}</h3>
                      <p className="text-[10px] text-muted-foreground">{group.desc}</p>
                    </div>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                  {group.reflexes.map(reflex => {
                    const priorityTier = reflex.isLateralized
                      ? corrections.getPriorityTier("primitiveReflexes", reflex.name, "L") ?? corrections.getPriorityTier("primitiveReflexes", reflex.name, "R")
                      : corrections.getPriorityTier("primitiveReflexes", reflex.name);
                    const setPriorityTier = (tier: FindingPriority | null) => {
                      if (reflex.isLateralized) corrections.setPriorityTierForSides("primitiveReflexes", reflex.name, ["L", "R"], tier);
                      else corrections.setPriorityTier("primitiveReflexes", reflex.name, undefined, tier);
                    };
                    const correctionSide = reflex.isLateralized
                      ? (reflexPattern[`${reflex.name} (R)`] === 'Inhibited' && reflexPattern[`${reflex.name} (L)`] !== 'Inhibited' ? "R" : "L")
                      : undefined;
                    const correctionProps = {
                      corrections: reflex.isLateralized
                        ? [...corrections.getCorrections("primitiveReflexes", reflex.name, "L"), ...corrections.getCorrections("primitiveReflexes", reflex.name, "R")]
                        : corrections.getCorrections("primitiveReflexes", reflex.name),
                      isPriority: Boolean(priorityTier),
                      onTogglePriority: () => setPriorityTier(priorityTier ? null : "priority"),
                      priorityTier,
                      onSetPriorityTier: setPriorityTier,
                      onAddCorrection: (c: any) => corrections.addCorrection("primitiveReflexes", reflex.name, c, correctionSide),
                    onUpdateCorrection: (c: any) => { const side = reflex.isLateralized ? (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x=>x.id===c.id) ? "L" : corrections.getCorrections("primitiveReflexes", reflex.name, "R").some(x=>x.id===c.id) ? "R" : "L") : undefined; corrections.updateCorrection("primitiveReflexes", reflex.name, c, side); },
                      onToggleHolding: (id: string) => {
                        if (reflex.isLateralized) {
                          if (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x => x.id === id)) corrections.toggleHolding("primitiveReflexes", reflex.name, id, "L");
                          else corrections.toggleHolding("primitiveReflexes", reflex.name, id, "R");
                        } else corrections.toggleHolding("primitiveReflexes", reflex.name, id);
                      },
                      onRemoveCorrection: (id: string) => {
                        if (reflex.isLateralized) {
                          if (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x => x.id === id)) corrections.removeCorrection("primitiveReflexes", reflex.name, id, "L");
                          else corrections.removeCorrection("primitiveReflexes", reflex.name, id, "R");
                        } else corrections.removeCorrection("primitiveReflexes", reflex.name, id);
                      },
                    };
                    return (
                      <PathwayRow key={reflex.id} itemName={reflex.name} {...correctionProps}>
                        <ReflexTestItem
                          reflex={reflex}
                          test={tests.find(t => t.reflex_id === reflex.id) || {}}
                          statusL={reflexPattern[`${reflex.name} (L)`]}
                          statusR={reflexPattern[`${reflex.name} (R)`]}
                          statusMidline={reflexPattern[reflex.name]}
                          isLateralized={reflex.isLateralized}
                          images={customImages[reflex.id]}
                          compact={compactMode}
                          priorityTier={priorityTier}
                          onSetPriorityTier={setPriorityTier}
                          onUpdate={updateTest}
                        />
                      </PathwayRow>
                    );
                  })}
                </div>
              )
            ))}
            {noTrack.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-3 px-1 py-1">
                  <div className="w-6 h-6 rounded-md bg-muted flex items-center justify-center text-[10px] font-semibold text-muted-foreground">
                    —
                  </div>
                  <h3 className="text-[13px] font-semibold text-muted-foreground">Other</h3>
                  <div className="flex-1 h-px bg-border" />
                </div>
                {noTrack.map(reflex => {
                  const priorityTier = reflex.isLateralized
                    ? corrections.getPriorityTier("primitiveReflexes", reflex.name, "L") ?? corrections.getPriorityTier("primitiveReflexes", reflex.name, "R")
                    : corrections.getPriorityTier("primitiveReflexes", reflex.name);
                  const setPriorityTier = (tier: FindingPriority | null) => {
                    if (reflex.isLateralized) corrections.setPriorityTierForSides("primitiveReflexes", reflex.name, ["L", "R"], tier);
                    else corrections.setPriorityTier("primitiveReflexes", reflex.name, undefined, tier);
                  };
                  const correctionSide = reflex.isLateralized
                    ? (reflexPattern[`${reflex.name} (R)`] === 'Inhibited' && reflexPattern[`${reflex.name} (L)`] !== 'Inhibited' ? "R" : "L")
                    : undefined;
                  const correctionProps = {
                    corrections: reflex.isLateralized ? [...corrections.getCorrections("primitiveReflexes", reflex.name, "L"), ...corrections.getCorrections("primitiveReflexes", reflex.name, "R")] : corrections.getCorrections("primitiveReflexes", reflex.name),
                    isPriority: Boolean(priorityTier),
                    onTogglePriority: () => setPriorityTier(priorityTier ? null : "priority"),
                    priorityTier,
                    onSetPriorityTier: setPriorityTier,
                    onAddCorrection: (c: any) => corrections.addCorrection("primitiveReflexes", reflex.name, c, correctionSide),
                    onUpdateCorrection: (c: any) => { const side = reflex.isLateralized ? (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x=>x.id===c.id) ? "L" : corrections.getCorrections("primitiveReflexes", reflex.name, "R").some(x=>x.id===c.id) ? "R" : "L") : undefined; corrections.updateCorrection("primitiveReflexes", reflex.name, c, side); },
                    onToggleHolding: (id: string) => { if (reflex.isLateralized) { if (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x=>x.id===id)) corrections.toggleHolding("primitiveReflexes", reflex.name, id, "L"); else corrections.toggleHolding("primitiveReflexes", reflex.name, id, "R"); } else corrections.toggleHolding("primitiveReflexes", reflex.name, id); },
                    onRemoveCorrection: (id: string) => { if (reflex.isLateralized) { if (corrections.getCorrections("primitiveReflexes", reflex.name, "L").some(x=>x.id===id)) corrections.removeCorrection("primitiveReflexes", reflex.name, id, "L"); else corrections.removeCorrection("primitiveReflexes", reflex.name, id, "R"); } else corrections.removeCorrection("primitiveReflexes", reflex.name, id); },
                  };
                  return (
                    <PathwayRow key={reflex.id} itemName={reflex.name} {...correctionProps}>
                      <ReflexTestItem reflex={reflex} test={tests.find(t => t.reflex_id === reflex.id) || {}} statusL={reflexPattern[`${reflex.name} (L)`]} statusR={reflexPattern[`${reflex.name} (R)`]} statusMidline={reflexPattern[reflex.name]} isLateralized={reflex.isLateralized} images={customImages[reflex.id]} compact={compactMode} priorityTier={priorityTier} onSetPriorityTier={setPriorityTier} onUpdate={updateTest} />
                    </PathwayRow>
                  );
                })}
              </div>
            )}
          </>
        );
      })()}
    </div>
  );
}