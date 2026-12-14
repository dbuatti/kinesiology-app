
import { useState, useEffect, useMemo } from "react";
import { TCM_CHANNELS } from "@/data/tcm-channel-data";
import { cn } from "@/lib/utils";
import { Activity, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { isMeridianPeakNow } from "@/utils/crm-utils";

const CLOCK_ORDER = ["LU", "LI", "ST", "SP", "HT", "SI", "BL", "KI", "PC", "SJ", "GB", "LV"];

const MeridianClock = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const currentHour = currentTime.getHours();

  const getActiveId = (hour: number) => {
    const channel = TCM_CHANNELS.find(c => isMeridianPeakNow(c.peakTime, hour));
    return channel?.id || null;
  };

  const activeId = getActiveId(currentHour);
  
  const nextId = useMemo(() => {
    if (!activeId) return null;
    const currentIndex = CLOCK_ORDER.indexOf(activeId);
    const nextIndex = (currentIndex + 1) % CLOCK_ORDER.length;
    return CLOCK_ORDER[nextIndex];
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [activeId, CLOCK_ORDER]);

  const displayId = hoveredId || activeId;
  const displayChannel = TCM_CHANNELS.find(c => c.id === displayId);
  const nextChannel = nextId ? TCM_CHANNELS.find(c => c.id === nextId) : null;
  const oppositeChannel = displayChannel ? TCM_CHANNELS.find(c => c.id === displayChannel.oppositeId) : null;

  return (
    <Card className="border border-border shadow-sm bg-card rounded-2xl overflow-hidden">
      <CardContent className="p-6 space-y-6">
        {/* The Visual Clock */}
        <div className="relative aspect-square max-w-[240px] mx-auto w-full">
          <div className="absolute inset-0 rounded-full border-4 border-muted shadow-inner" />
          
          {CLOCK_ORDER.map((id, index) => {
            const channel = TCM_CHANNELS.find(_c => {
              const ch = TCM_CHANNELS.find(item => item.id === id);
              return ch;
            })!;
            const isActive = activeId === id;
            const isHovered = hoveredId === id;
            const rotation = index * 30;

            return (
              <div 
                key={id}
                className="absolute inset-0 transition-all duration-500"
                style={{ transform: `rotate(${rotation}deg)` }}
              >
                <button
                  onMouseEnter={() => setHoveredId(id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={cn(
                    "absolute top-0 left-1/2 -translate-x-1/2 w-8 h-12 -mt-2 rounded-lg transition-all duration-300 flex flex-col items-center justify-center gap-0.5 border-2",
                    isActive ? "bg-indigo-600 border-indigo-400 shadow-lg scale-110 z-20" : 
                    isHovered ? "bg-foreground border-border scale-105 z-10" :
                    "bg-card border-muted shadow-sm"
                  )}
                >
                  <span className={cn(
                    "text-[10px] font-semibold",
                    isActive || isHovered ? "text-primary-foreground" : "text-muted-foreground"
                  )}>
                    {channel.code}
                  </span>
                  <div className={cn(
                    "w-1 h-1 rounded-full",
                    channel.color.split(' ')[0]
                  )} />
                </button>
              </div>
            );
          })}

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-24 h-24 bg-card rounded-full shadow-xl border-2 border-muted flex flex-col items-center justify-center text-center p-2">
              <p className="text-xs font-semibold text-foreground tabular-nums">
                {format(currentTime, "h:mm a")}
              </p>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.14em] mt-0.5">
                Peak
              </p>
              <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 truncate max-w-full px-1">
                {TCM_CHANNELS.find(c => c.id === activeId)?.name}
              </p>
            </div>
          </div>
        </div>

        {/* Detail Panel */}
        {displayChannel && (
          <div className="space-y-4 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-primary-foreground shadow-sm", displayChannel.color.split(' ')[0])}>
                  <Activity size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{displayChannel.name}</h3>
                  <p className="text-xs font-medium text-muted-foreground">{displayChannel.peakTime}</p>
                </div>
              </div>
              {nextChannel && !hoveredId && (
                <div className="text-right">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.14em] flex items-center justify-end gap-1">
                    Next <ArrowRight size={8} />
                  </p>
                  <p className="text-[10px] font-bold text-muted-foreground">{nextChannel.name}</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-900/30 relative overflow-hidden">
                <p className="text-[10px] font-semibold text-indigo-400 uppercase tracking-[0.14em] mb-1">Partner</p>
                <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-100">{oppositeChannel?.name}</p>
              </div>
              <div className="p-3 bg-rose-50 dark:bg-rose-900/20 rounded-xl border border-rose-100 dark:border-rose-900/30">
                <p className="text-[10px] font-semibold text-rose-400 uppercase tracking-[0.14em] mb-1">Emotions</p>
                <div className="flex flex-wrap gap-1">
                  {displayChannel.emotions.slice(0, 3).map(e => (
                    <Badge key={e} variant="outline" className="bg-card border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 text-[10px] font-bold px-1.5 py-0">
                      {e}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default MeridianClock;