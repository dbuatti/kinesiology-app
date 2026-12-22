
import { useState, useEffect, useMemo, useRef } from "react";
import { CRANIAL_NERVES, CranialNerve } from "@/data/cranial-nerve-data";
import { useCranialNerveTests } from "@/hooks/useCranialNerveTests";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ImageIcon,
  Loader2,
  Hand,
  PlayCircle,
  CheckCircle2,
  ArrowRightLeft,
  Info,
  Search,
  Activity,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Stethoscope,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { categoryTone } from "@/components/crm/v2/categoryConstants";
import { supabase } from "@/integrations/supabase/client";
import { safeParse } from "@/utils/safe-json";
import { CranialNerveTest } from "@/types/crm";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import StimResultsSummary from "@/components/crm/StimResultsSummary";
import { PathwayRow } from "@/components/crm/reflex-corrections/PathwayRow";
import { useItemCorrections } from "@/components/crm/reflex-corrections/useItemCorrections";
import { clickableProps } from '@/lib/a11y';
import type { FindingPriority } from "@/components/crm/v2/v2-utils";

interface NerveTestItemProps {
  nerve: CranialNerve;
  test: Partial<CranialNerveTest>;
  statusL?: 'Clear' | 'Inhibited';
  statusR?: 'Clear' | 'Inhibited';
  statusMidline?: 'Clear' | 'Inhibited';
  isLateralized: boolean;
  images: { primary: string | null, secondary: string | null } | undefined;
  showImage: boolean;
  compact?: boolean;
  priorityTier?: FindingPriority | null;
  onSetPriorityTier?: (tier: FindingPriority | null) => void;
  onUpdate: (nerveId: string, updates: Partial<CranialNerveTest>, side?: 'L' | 'R') => Promise<void>;
  onShowInfo?: (nerveId: number) => void;
}

const NerveTestItem = ({ nerve, test, statusL, statusR, statusMidline, isLateralized, images, showImage, compact, priorityTier = null, onSetPriorityTier, onUpdate, onShowInfo }: NerveTestItemProps) => {
  const [localNotes, setLocalNotes] = useState(test.notes || "");
  const [showDysfunction, setShowDysfunction] = useState(false);
  const [showProtocol, setShowProtocol] = useState(false);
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
      onUpdate(nerve.id.toString(), { notes: val });
    }, 1000);
  };

  const handleClear = async () => {
    await onUpdate(nerve.id.toString(), {
      is_inhibited: false,
      stim_results: {},
      is_priority: false,
      is_primary_priority: false,
    });
    onSetPriorityTier?.(null);
  };

  const handleBilateralToggle = async (checked: boolean) => {
    await onUpdate(nerve.id.toString(), { is_inhibited: checked }, 'L');
    await onUpdate(nerve.id.toString(), { is_inhibited: checked }, 'R');
  };

  const hasImages = images?.primary || images?.secondary;
  const isAnyInhibited = statusL === 'Inhibited' || statusR === 'Inhibited' || statusMidline === 'Inhibited' || test.is_inhibited;
  const isBilateral = statusL === 'Inhibited' && statusR === 'Inhibited';

  // Stim grids, images and reference text stay collapsed until needed — twelve
  // nerves read as twelve rows. Expanded on click, or when the nerve is marked
  // inhibited.
  const [expanded, setExpanded] = useState(() => isAnyInhibited);
  const [userToggled, setUserToggled] = useState(false);
  useEffect(() => {
    if (userToggled) return;
    if (isAnyInhibited) setExpanded(true);
  }, [isAnyInhibited, userToggled]);

  return (
    <section className={cn(
      "rounded-xl border transition-all",
      compact ? "p-2 space-y-1" : "p-3 space-y-2",
      priorityTier === "primary" ? "bg-gold/[0.06] border-gold/35" :
      priorityTier === "priority" ? "bg-primary/[0.04] border-primary/20" :
      !isAnyInhibited && (statusL === 'Clear' || statusR === 'Clear' || statusMidline === 'Clear') ? "bg-success/[0.04] border-success/20" :
      "border-border bg-card"
    )}>
      <div className={cn("flex flex-col md:flex-row md:items-center justify-between gap-2", compact ? "pb-0" : "pb-2 border-b border-border/50")}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => { setUserToggled(true); setExpanded((v) => !v); }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
            title={expanded ? "Collapse nerve details" : "Expand nerve details"}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse nerve details" : "Expand nerve details"}
          >
            <ChevronRight size={12} className={cn("transition-transform", expanded && "rotate-90")} />
          </button>
          <div
            className="flex items-center gap-2 cursor-pointer group/title"
            {...clickableProps(() => onShowInfo?.(nerve.id))}
          >
            <h2 className="text-sm font-semibold text-foreground group-hover/title:text-primary transition-colors">
              {nerve.name}: {nerve.latinName}
            </h2>
            <Info size={14} className="text-muted-foreground/60 group-hover/title:text-primary transition-colors" />
          </div>
          <Badge variant="outline" className="border-border text-muted-foreground font-medium text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full">
            {nerve.nuclei} • {nerve.toneEffect}
          </Badge>
          {!isAnyInhibited && (statusL === 'Clear' || statusR === 'Clear' || statusMidline === 'Clear') && (
            <Badge className="bg-success/10 text-success-strong border-none font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full">
              <CheckCircle2 size={8} className="mr-1" /> Clear
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-4 print:hidden">
          <div className="flex items-center gap-3 border-r border-border pr-4">
            {isLateralized ? (
              <>
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id={`inhib-l-${nerve.id}`}
                    checked={statusL === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate(nerve.id.toString(), { is_inhibited: !!checked }, 'L')}
                    className="h-3.5 w-3.5 border-border rounded-sm"
                  />
                  <label htmlFor={`inhib-l-${nerve.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                    L
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id={`inhib-r-${nerve.id}`}
                    checked={statusR === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate(nerve.id.toString(), { is_inhibited: !!checked }, 'R')}
                    className="h-3.5 w-3.5 border-border rounded-sm"
                  />
                  <label htmlFor={`inhib-r-${nerve.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                    R
                  </label>
                </div>
                <div className="flex items-center gap-2 ml-1">
                  <Checkbox 
                    id={`inhib-both-${nerve.id}`}
                    checked={isBilateral}
                    onCheckedChange={(checked) => handleBilateralToggle(!!checked)}
                    className="h-3.5 w-3.5 border-primary rounded-sm data-[state=checked]:bg-primary"
                  />
                  <label htmlFor={`inhib-both-${nerve.id}`} className="text-[10px] font-medium uppercase tracking-[0.14em] cursor-pointer text-primary">
                    Both
                  </label>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id={`inhib-mid-${nerve.id}`}
                  checked={statusMidline === 'Inhibited'}
                  onCheckedChange={(checked) => onUpdate(nerve.id.toString(), { is_inhibited: !!checked })}
                  className="h-3.5 w-3.5 border-border rounded-sm"
                />
                  <label htmlFor={`inhib-mid-${nerve.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
                    Inhib
                  </label>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Checkbox 
                id={`priority-${nerve.id}`}
                checked={priorityTier === "priority" || priorityTier === "primary"}
                onCheckedChange={(checked) => onSetPriorityTier?.(checked ? "priority" : null)}
                className="h-3.5 w-3.5 border-border rounded-sm"
              />
              <label htmlFor={`priority-${nerve.id}`} className="text-xs font-medium cursor-pointer text-muted-foreground">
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
      </div>

      {expanded && (
        <>
      <StimResultsSummary
        kind="nerve"
        nerve={nerve}
        stimResults={test.stim_results}
        className="mt-2 pt-2 border-t border-border/50"
      />

      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <Hand size={10} /> Reflex Point
                </div>
                <p className="text-xs font-medium text-foreground leading-tight">{nerve.reflexPoint}</p>
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <PlayCircle size={10} /> Stimulus
                </div>
                <p className="text-xs font-medium text-foreground leading-tight">{nerve.stimulus}</p>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <ArrowRightLeft size={10} /> Stem & Primary Efferent
              </div>
              <p className="text-xs font-semibold text-foreground leading-tight">{nerve.stemPoint}</p>
              <p className="text-[10px] font-medium text-muted-foreground leading-relaxed">{nerve.primaryEfferent}</p>
            </div>

            {nerve.delineationGuide && (
              <div className="p-3 bg-muted/50 rounded-xl border border-border animate-in fade-in slide-in-from-top-1 duration-300">
                <div className="flex items-center gap-2 mb-2">
                  <ArrowRightLeft size={12} className="text-primary" />
                  <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-primary">Delineation Guide</span>
                </div>
                <p className="text-[10px] font-medium text-foreground leading-relaxed whitespace-pre-line">
                  {nerve.delineationGuide}
                </p>
              </div>
            )}

            <div className="space-y-1">
              <textarea 
                value={localNotes}
                onChange={(e) => handleNotesChange(e.target.value)}
                className="w-full min-h-[40px] bg-muted/30 border-none rounded-lg p-2 text-xs font-medium focus:ring-1 focus:ring-primary transition-all resize-none"
                placeholder="Findings..."
              />
            </div>

            {(nerve.dysfunctionConsequences || nerve.assessmentProtocol || nerve.dysfunctionSigns?.length) && (
              <div className="space-y-2 pt-2 border-t border-border/50 print:hidden">
                {(nerve.dysfunctionConsequences || nerve.dysfunctionSigns?.length) && (
                  <>
                    <button
                      onClick={() => setShowDysfunction(!showDysfunction)}
                      className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showDysfunction ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                      <AlertTriangle size={10} className="text-destructive" />
                      Dysfunction Signs & Consequences
                    </button>
                    {showDysfunction && (
                      <div className="p-3 bg-destructive/5 rounded-xl border border-destructive/10 animate-in fade-in duration-200 space-y-2">
                        {nerve.dysfunctionSigns?.length ? (
                          <ul className="space-y-1">
                            {nerve.dysfunctionSigns.map((sign) => (
                              <li key={sign} className="flex items-start gap-2 text-[10px] font-medium text-foreground/80 leading-relaxed">
                                <span className="w-1 h-1 rounded-full bg-destructive mt-1.5 shrink-0" />
                                {sign}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {nerve.dysfunctionConsequences && (
                          <p className="text-[10px] font-medium text-foreground/80 leading-relaxed whitespace-pre-line">
                            {nerve.dysfunctionConsequences}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
                {nerve.assessmentProtocol && (
                  <>
                    <button
                      onClick={() => setShowProtocol(!showProtocol)}
                      className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showProtocol ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                      <Stethoscope size={10} className="text-primary" />
                      Assessment Protocol
                    </button>
                    {showProtocol && (
                      <div className="p-3 bg-primary/5 rounded-xl border border-primary/10 animate-in fade-in duration-200">
                        <p className="text-[10px] font-medium text-foreground/80 leading-relaxed whitespace-pre-line">
                          {nerve.assessmentProtocol}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4">
            {showImage && hasImages ? (
              <div className="flex h-32 rounded-lg overflow-hidden border border-border">
                {images.primary && (
                  <div className="flex-1 bg-muted overflow-hidden">
                    <img loading="lazy" decoding="async" src={images.primary} alt="Primary" className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity" />
                  </div>
                )}
                {images.secondary && (
                  <div className="flex-1 bg-muted overflow-hidden">
                    <img loading="lazy" decoding="async" src={images.secondary} alt="Secondary" className="w-full h-full object-cover opacity-80 hover:opacity-100 transition-opacity" />
                  </div>
                )}
              </div>
            ) : showImage && (
              <div className="h-full min-h-[60px] border border-dashed border-border rounded-xl flex items-center justify-center text-muted-foreground bg-muted/20">
                <ImageIcon size={16} className="opacity-10" />
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
};

const NERVE_CLUSTERS = [
  { id: 'sensory', label: 'Sensory (I, II)', ids: [1, 2] },
  { id: 'eye-motor', label: 'Eye Motor (III, IV, V, VI)', ids: [3, 4, 5, 6] },
  { id: 'face', label: 'Face (VII, VIII)', ids: [7, 8] },
  { id: 'vagal-throat', label: 'Vagal & Throat (IX, X, XI, XII)', ids: [9, 10, 11, 12] }
];

export function CranialNerveAssessment({ 
  appointmentId, 
  priorityPattern, 
  updatePriorityPattern,
  showImages,
  compactMode,
  onShowInfo,
  saveField,
  onUpdate,
}: { 
  appointmentId: string;
  priorityPattern?: string | null;
  updatePriorityPattern?: (category: string, itemName: string, status: 'Clear' | 'Inhibited' | null, side?: 'L' | 'R') => Promise<void>;
  showImages: boolean;
  compactMode?: boolean;
  onShowInfo?: (nerveId: number) => void;
  saveField?: (field: string, value: any) => Promise<void>;
  onUpdate?: () => void;
}) {
  const { tests, loading, updateTest } = useCranialNerveTests(appointmentId, priorityPattern, updatePriorityPattern);
  const corrections = useItemCorrections({ priority_pattern: priorityPattern }, saveField ?? (async () => {}), onUpdate ?? (() => {}));
  const [showOnlyInhibited, setShowOnlyInhibited] = useState(false);
  const [showOnlyPriority, setShowOnlyPriority] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customImages, setCustomImages] = useState<Record<string, { primary: string | null, secondary: string | null }>>({});

  const pattern = useMemo(() => safeParse(priorityPattern, {} as any), [priorityPattern]);
  const nervePattern = useMemo(() => pattern.cranialNerves || {}, [pattern]);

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
        console.error("Error fetching nerve images:", err);
      }
    };
    fetchImages();
  }, []);

  const filteredNerves = useMemo(() => {
    return CRANIAL_NERVES.filter(nerve => {
      const test = tests.find(t => t.nerve_id === nerve.id.toString()) || { is_inhibited: false };
      const nerveName = `${nerve.name}: ${nerve.latinName}`;
      
      const matchesSearch = nerveName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           nerve.nuclei.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           nerve.stemPoint.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           nerve.reflexPoint.toLowerCase().includes(searchQuery.toLowerCase());
      
      const isAnyInhib = nervePattern[`${nerveName} (L)`] === 'Inhibited' ||
                        nervePattern[`${nerveName} (R)`] === 'Inhibited' ||
                        nervePattern[nerveName] === 'Inhibited' ||
                        test.is_inhibited;

      const matchesInhibited = showOnlyInhibited ? isAnyInhib : true;
      
      const priorityTier = nerve.isLateralized
        ? corrections.getPriorityTier("cranialNerves", nerveName, "L") ?? corrections.getPriorityTier("cranialNerves", nerveName, "R")
        : corrections.getPriorityTier("cranialNerves", nerveName);
      const matchesPriority = showOnlyPriority ? Boolean(priorityTier) : true;
      
      return matchesSearch && matchesInhibited && matchesPriority;
    });
  }, [tests, searchQuery, showOnlyInhibited, showOnlyPriority, nervePattern, corrections]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-4">
        <Loader2 className="animate-spin text-primary" size={32} />
        <p className="text-xs font-medium text-muted-foreground">Loading Assessment...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-muted/50 p-2 rounded-xl border border-border shadow-inner print:hidden mb-2">
        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-48">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder="Search nerves..."
              className="pl-8 h-10 rounded-md border-border bg-card text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center space-x-2 px-3 border-l border-border">
            <Switch
              id="inhibited-filter-nerve"
              checked={showOnlyInhibited}
              onCheckedChange={setShowOnlyInhibited}
              className="data-[state=checked]:bg-destructive scale-[0.6]"
            />
            <Label htmlFor="inhibited-filter-nerve" className="text-xs font-medium cursor-pointer text-muted-foreground">
              Only Inhibited
            </Label>
          </div>
          <div className="flex items-center space-x-2 px-3 border-l border-border">
            <Switch
              id="priority-filter-nerve"
              checked={showOnlyPriority}
              onCheckedChange={setShowOnlyPriority}
              className="data-[state=checked]:bg-primary scale-[0.6]"
            />
            <Label htmlFor="priority-filter-nerve" className="text-xs font-medium cursor-pointer text-muted-foreground">
              Only Priority
            </Label>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-card border-border font-medium text-[10px] uppercase tracking-[0.14em] px-2 py-1 rounded-full">
            {CRANIAL_NERVES.filter((nerve) => {
              const name = `${nerve.name}: ${nerve.latinName}`;
              const test = tests.find((t) => t.nerve_id === nerve.id.toString());
              return nervePattern[`${name} (L)`] === 'Inhibited' ||
                nervePattern[`${name} (R)`] === 'Inhibited' ||
                nervePattern[name] === 'Inhibited' ||
                Boolean(test?.is_inhibited);
            }).length} Active
          </Badge>
        </div>
      </div>

      <div className="space-y-6">
        {NERVE_CLUSTERS.map(cluster => {
          const nerveTone = categoryTone('cranialNerves');
          const clusterNerves = filteredNerves.filter(n => cluster.ids.includes(n.id));
          if (clusterNerves.length === 0) return null;

          return (
            <div key={cluster.id} className="space-y-4">
              <div className="flex items-center gap-3 px-2">
                <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", nerveTone.tile)}>
                  <Activity size={16} />
                </div>
                <h3 className="text-sm font-medium text-foreground uppercase tracking-[0.14em]">{cluster.label}</h3>
                <div className="flex-1 h-px bg-muted" />
              </div>
              
              <div className="grid grid-cols-1 gap-4">
                {clusterNerves.map((nerve) => {
                  const nerveName = `${nerve.name}: ${nerve.latinName}`;
                  const priorityTier = nerve.isLateralized
                    ? corrections.getPriorityTier("cranialNerves", nerveName, "L") ?? corrections.getPriorityTier("cranialNerves", nerveName, "R")
                    : corrections.getPriorityTier("cranialNerves", nerveName);
                  const setPriorityTier = (tier: FindingPriority | null) => {
                    if (nerve.isLateralized) corrections.setPriorityTierForSides("cranialNerves", nerveName, ["L", "R"], tier);
                    else corrections.setPriorityTier("cranialNerves", nerveName, undefined, tier);
                  };
                  const correctionSide = nerve.isLateralized
                    ? (nervePattern[`${nerveName} (R)`] === 'Inhibited' && nervePattern[`${nerveName} (L)`] !== 'Inhibited' ? "R" : "L")
                    : undefined;
                  const correctionProps = {
                    corrections: nerve.isLateralized ? [...corrections.getCorrections("cranialNerves", nerveName, "L"), ...corrections.getCorrections("cranialNerves", nerveName, "R")] : corrections.getCorrections("cranialNerves", nerveName),
                    isPriority: Boolean(priorityTier),
                    onTogglePriority: () => setPriorityTier(priorityTier ? null : "priority"),
                    priorityTier,
                    onSetPriorityTier: setPriorityTier,
                    onAddCorrection: (c: any) => corrections.addCorrection("cranialNerves", nerveName, c, correctionSide),
                    onUpdateCorrection: (c: any) => { const side = nerve.isLateralized ? (corrections.getCorrections("cranialNerves", nerveName, "L").some(x=>x.id===c.id) ? "L" : corrections.getCorrections("cranialNerves", nerveName, "R").some(x=>x.id===c.id) ? "R" : "L") : undefined; corrections.updateCorrection("cranialNerves", nerveName, c, side); },
                    onToggleHolding: (id: string) => { if (nerve.isLateralized) { if (corrections.getCorrections("cranialNerves", nerveName, "L").some(x=>x.id===id)) corrections.toggleHolding("cranialNerves", nerveName, id, "L"); else corrections.toggleHolding("cranialNerves", nerveName, id, "R"); } else corrections.toggleHolding("cranialNerves", nerveName, id); },
                    onRemoveCorrection: (id: string) => { if (nerve.isLateralized) { if (corrections.getCorrections("cranialNerves", nerveName, "L").some(x=>x.id===id)) corrections.removeCorrection("cranialNerves", nerveName, id, "L"); else corrections.removeCorrection("cranialNerves", nerveName, id, "R"); } else corrections.removeCorrection("cranialNerves", nerveName, id); },
                  };
                  return (
                    <PathwayRow key={nerve.id} itemName={nerveName} {...correctionProps}>
                      <NerveTestItem
                        nerve={nerve}
                        test={tests.find(t => t.nerve_id === nerve.id.toString()) || {}}
                        statusL={nervePattern[`${nerveName} (L)`]}
                        statusR={nervePattern[`${nerveName} (R)`]}
                        statusMidline={nervePattern[nerveName]}
                        isLateralized={nerve.isLateralized || false}
                        images={customImages[`cn${nerve.id}`]}
                        showImage={showImages}
                        compact={compactMode}
                        priorityTier={priorityTier}
                        onSetPriorityTier={setPriorityTier}
                        onUpdate={updateTest}
                        onShowInfo={onShowInfo}
                      />
                    </PathwayRow>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}