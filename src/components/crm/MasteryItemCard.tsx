
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dumbbell,
  Baby,
  Brain,
  Zap,
  TrendingUp,
  Clock,
  PlayCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MasteryStat } from "@/utils/mastery-stats";
import { formatDistanceToNow } from "date-fns";

interface MasteryItemCardProps {
  stat: MasteryStat;
  onClick?: () => void;
}

const MasteryItemCard = ({ stat, onClick }: MasteryItemCardProps) => {
  const Icon = stat.category === 'Muscles' ? Dumbbell :
               stat.category === 'Reflexes' ? Baby :
               stat.category === 'Brain Zones' ? Brain : Zap;

  const levelColors = {
    'Novice': 'bg-rose-500',
    'Competent': 'bg-amber-500',
    'Proficient': 'bg-indigo-500',
    'Master': 'bg-primary'
  };

  const levelText = {
    'Novice': 'text-rose-600',
    'Competent': 'text-amber-600',
    'Proficient': 'text-indigo-600',
    'Master': 'text-primary-strong'
  };

  // Progress towards next level (max 15 for Master)
  const progress = Math.min((stat.count / 15) * 100, 100);

  return (
    <Card 
      className="border-none shadow-sm hover:shadow-md transition-all cursor-pointer group rounded-2xl overflow-hidden bg-card"
      onClick={onClick}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className={cn(
              "w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-primary-foreground shadow-sm transition-transform group-hover:scale-110",
              levelColors[stat.masteryLevel]
            )}>
              <Icon size={20} />
            </div>
            <div className="min-w-0">
              <h4 className="font-semibold text-sm text-foreground leading-tight group-hover:text-primary transition-colors">{stat.name}</h4>
              <p className="text-xs font-medium text-muted-foreground mt-0.5">{stat.category}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <Badge variant="outline" className={cn("border-none font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0.5", levelText[stat.masteryLevel], "bg-muted/50")}>
              {stat.masteryLevel}
            </Badge>
            {stat.videoUrl && (
              <a 
                href={stat.videoUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="-m-1.5 p-1.5 text-primary hover:text-primary-strong transition-colors coarse:-m-3 coarse:p-3"
                title="Watch lesson"
                aria-label={`Watch lesson: ${stat.name}`}
              >
                <PlayCircle size={14} className="fill-primary/10" />
              </a>
            )}
          </div>
        </div>

          <Progress value={progress} className={cn("h-1.5", `[&>div]:${levelColors[stat.masteryLevel]}`)} />

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums">
          <div className="flex items-center gap-1.5">
            <TrendingUp size={12} className="text-rose-500" />
            <span className="text-[11px] font-medium text-muted-foreground">
              {stat.count} {stat.count === 1 ? "log" : "logs"} · {stat.dysfunctionRate}% dysfunction
            </span>
          </div>
          {stat.lastLogged && (
            <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <Clock size={10} />
              {formatDistanceToNow(new Date(stat.lastLogged), { addSuffix: true })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default MasteryItemCard;