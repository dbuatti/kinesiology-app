
import { useState, useEffect, useMemo } from "react";
import { BRAIN_REFLEX_POINTS, BrainReflexPoint } from "@/data/brain-reflex-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Hand,
  PlayCircle,
  CheckCircle2,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { safeParse } from "@/utils/safe-json";
import { PathwayRow } from "@/components/crm/reflex-corrections/PathwayRow";
import { useItemCorrections } from "@/components/crm/reflex-corrections/useItemCorrections";

interface ZoneTestItemProps {
  point: BrainReflexPoint;
  statusL?: 'Clear' | 'Inhibited';
  statusR?: 'Clear' | 'Inhibited';
  statusMidline?: 'Clear' | 'Inhibited';
  isLateralized: boolean;
  imageUrl?: string | null;
  showImage: boolean;
  compact?: boolean;
  onUpdate: (category: string, itemName: string, status: 'Clear' | 'Inhibited' | null, side?: 'L' | 'R') => Promise<void>;
}

const ZoneTestItem = ({ point, statusL, statusR, statusMidline, isLateralized, imageUrl, showImage, compact, onUpdate }: ZoneTestItemProps) => {
  const hasInhibition = statusL === 'Inhibited' || statusR === 'Inhibited' || statusMidline === 'Inhibited';
  const stimulus = point.stimulus || point.technique;
  const isFullyClear = (isLateralized ? (statusL === 'Clear' && statusR === 'Clear') : statusMidline === 'Clear');

  return (
    <section className={cn(
      "p-4 rounded-xl border transition-all",
      hasInhibition ? "bg-primary/[0.04] border-primary/20" : 
      isFullyClear ? "bg-success/[0.04] border-success/20 opacity-80" :
      "border-border bg-card"
    )}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border/50 pb-2 mb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-[15px] font-semibold text-foreground">
            {point.name}
          </h2>
          <Badge variant="outline" className="border-border text-muted-foreground font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0 rounded-full">
            {point.category} • {point.lateralization}
          </Badge>
        </div>

        <div className="flex items-center gap-4 print:hidden">
          <div className="flex items-center gap-3 border-r border-border pr-4">
            {isLateralized ? (
              <>
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id={`inhib-l-${point.id}`}
                    checked={statusL === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate('brainZones', point.name, checked ? 'Inhibited' : 'Clear', 'L')}
                    className="h-3.5 w-3.5 border-muted-foreground rounded-sm coarse:h-5 coarse:w-5"
                  />
                  <label htmlFor={`inhib-l-${point.id}`} className="flex items-center text-xs font-medium cursor-pointer text-muted-foreground coarse:min-h-10">
                    L Inhib
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id={`inhib-r-${point.id}`}
                    checked={statusR === 'Inhibited'}
                    onCheckedChange={(checked) => onUpdate('brainZones', point.name, checked ? 'Inhibited' : 'Clear', 'R')}
                    className="h-3.5 w-3.5 border-muted-foreground rounded-sm coarse:h-5 coarse:w-5"
                  />
                  <label htmlFor={`inhib-r-${point.id}`} className="flex items-center text-xs font-medium cursor-pointer text-muted-foreground coarse:min-h-10">
                    R Inhib
                  </label>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id={`inhib-mid-${point.id}`}
                  checked={statusMidline === 'Inhibited'}
                  onCheckedChange={(checked) => onUpdate('brainZones', point.name, checked ? 'Inhibited' : 'Clear')}
                  className="h-3.5 w-3.5 border-muted-foreground rounded-sm coarse:h-5 coarse:w-5"
                />
                <label htmlFor={`inhib-mid-${point.id}`} className="flex items-center text-xs font-medium cursor-pointer text-muted-foreground coarse:min-h-10">
                  Inhibited
                </label>
              </div>
            )}
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => isLateralized ? (onUpdate('brainZones', point.name, 'Clear', 'L'), onUpdate('brainZones', point.name, 'Clear', 'R')) : onUpdate('brainZones', point.name, 'Clear')}
            className="h-7 px-2 text-[11px] coarse:h-10 font-semibold text-success-strong hover:bg-success/10 rounded-md"
          >
            <CheckCircle2 size={10} className="mr-1" /> Clear
          </Button>
        </div>
      </div>

      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={cn("space-y-3", showImage && imageUrl ? "lg:col-span-8" : "lg:col-span-12")}>
            <div className={cn("grid grid-cols-1 gap-3", stimulus && "sm:grid-cols-2")}>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <Hand size={10} /> Location
                </div>
                <p className="text-[13px] font-medium text-foreground leading-snug">{point.location}</p>
              </div>
              
              {stimulus && (
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <PlayCircle size={10} /> Stimulus
                </div>
                <p className="text-[13px] font-medium text-foreground leading-snug">{stimulus}</p>
              </div>
              )}
            </div>
          </div>

          {showImage && imageUrl && (
            <div className="aspect-video overflow-hidden rounded-lg border border-border bg-muted/50 p-1 lg:col-span-4">
              <img loading="lazy" decoding="async" src={imageUrl} alt="Reference" className="w-full h-full object-cover rounded-md opacity-80" />
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export function BrainZoneAssessment({ 
  priorityPattern, 
  updatePriorityPattern,
  showImages,
  compactMode,
  saveField,
  onUpdate,
}: { 
  priorityPattern?: string | null;
  updatePriorityPattern: (category: string, itemName: string, status: 'Clear' | 'Inhibited' | null, side?: 'L' | 'R') => Promise<void>;
  showImages: boolean;
  compactMode?: boolean;
  saveField?: (field: string, value: any) => Promise<void>;
  onUpdate?: () => void;
}) {
  const corrections = useItemCorrections({ priority_pattern: priorityPattern }, saveField ?? (async () => {}), onUpdate ?? (() => {}));
  const [searchQuery, setSearchQuery] = useState("");
  const [customImages, setCustomImages] = useState<Record<string, string | null>>({});

  const pattern = useMemo(() => safeParse(priorityPattern, {} as any), [priorityPattern]);
  const zonePattern = pattern.brainZones || {};

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        // Fetch secondary_image_url as requested
        const { data } = await supabase.from('brain_reflex_customizations').select('reflex_id, secondary_image_url').eq('user_id', user.id);
        const mapping: Record<string, string | null> = {};
        data?.forEach(item => {
          mapping[item.reflex_id] = item.secondary_image_url;
        });
        setCustomImages(mapping);
      } catch (err) {
        console.error("Error fetching zone images:", err);
      }
    };
    fetchImages();
  }, []);

  const brainZones = useMemo(() => 
    BRAIN_REFLEX_POINTS.filter(p => p.category !== 'Cranial Nerve'), 
  []);

  const filteredZones = useMemo(() => {
    return brainZones.filter(p => 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [brainZones, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <div className="relative w-full md:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
          <Input
            placeholder="Search brain zones..."
            className="pl-8 h-10 rounded-md border-border bg-card text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 min-[1440px]:grid-cols-2 min-[1440px]:group-has-[[data-dock-open]]/session:grid-cols-1">
        {filteredZones.map((point) => {
          const isLateralized = point.lateralization !== 'Bilateral' && point.lateralization !== 'Mixed';
          const correctionProps = {
            corrections: isLateralized ? [...corrections.getCorrections("brainZones", point.name, "L"), ...corrections.getCorrections("brainZones", point.name, "R")] : corrections.getCorrections("brainZones", point.name),
            isPriority: isLateralized ? corrections.isPriority("brainZones", point.name, "L") || corrections.isPriority("brainZones", point.name, "R") : corrections.isPriority("brainZones", point.name),
            onTogglePriority: () => isLateralized ? (corrections.togglePriority("brainZones", point.name, "L"), corrections.togglePriority("brainZones", point.name, "R")) : corrections.togglePriority("brainZones", point.name),
            priorityTier: isLateralized ? corrections.getPriorityTier("brainZones", point.name, "L") ?? corrections.getPriorityTier("brainZones", point.name, "R") : corrections.getPriorityTier("brainZones", point.name),
            onSetPriorityTier: (tier: any) => isLateralized ? corrections.setPriorityTierForSides("brainZones", point.name, ["L", "R"], tier) : corrections.setPriorityTier("brainZones", point.name, undefined, tier),
            onAddCorrection: (c: any) => corrections.addCorrection(
              "brainZones",
              point.name,
              c,
              isLateralized
                ? (zonePattern[`${point.name} (R)`] === 'Inhibited' && zonePattern[`${point.name} (L)`] !== 'Inhibited' ? "R" : "L")
                : undefined,
            ),
                    onUpdateCorrection: (c: any) => { const side = isLateralized ? (corrections.getCorrections("brainZones", point.name, "L").some(x=>x.id===c.id) ? "L" : corrections.getCorrections("brainZones", point.name, "R").some(x=>x.id===c.id) ? "R" : "L") : undefined; corrections.updateCorrection("brainZones", point.name, c, side); },
            onToggleHolding: (id: string) => { if (isLateralized) { if (corrections.getCorrections("brainZones", point.name, "L").some(x=>x.id===id)) corrections.toggleHolding("brainZones", point.name, id, "L"); else corrections.toggleHolding("brainZones", point.name, id, "R"); } else corrections.toggleHolding("brainZones", point.name, id); },
            onRemoveCorrection: (id: string) => { if (isLateralized) { if (corrections.getCorrections("brainZones", point.name, "L").some(x=>x.id===id)) corrections.removeCorrection("brainZones", point.name, id, "L"); else corrections.removeCorrection("brainZones", point.name, id, "R"); } else corrections.removeCorrection("brainZones", point.name, id); },
          };
          return (
            <PathwayRow pillsBelow key={point.id} itemName={point.name} {...correctionProps}>
              <ZoneTestItem
                point={point}
                statusL={zonePattern[`${point.name} (L)`]}
                statusR={zonePattern[`${point.name} (R)`]}
                statusMidline={zonePattern[point.name]}
                isLateralized={isLateralized}
                imageUrl={customImages[point.id]}
                showImage={showImages}
                compact={compactMode}
                onUpdate={updatePriorityPattern}
              />
            </PathwayRow>
          );
        })}
      </div>
    </div>
  );
}