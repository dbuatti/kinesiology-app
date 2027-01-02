
import { useState, Children } from 'react';
import type { ReactNode } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Fingerprint,
  Target,
  ShieldAlert,
  MoreHorizontal,
  Trash2,
  ArrowRight,
  Plus,
  Zap,
  Crown,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import StarRating from './StarRating';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";

import type { BacklogItem } from './FractalTool';

interface FractalNodeProps {
  item: BacklogItem;
  children?: ReactNode;
  level: number;
  onUpdateRating: (id: string, rating: number) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, parentId: string | null) => void;
  onProcess: (item: BacklogItem) => void;
  allPossibleParents: BacklogItem[];
  sessionCount: number;
}

const FractalNode = ({ 
  item, 
  children, 
  level, 
  onUpdateRating, 
  onDelete, 
  onMove,
  onProcess,
  allPossibleParents,
  sessionCount
}: FractalNodeProps) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasChildren = Children.count(children) > 0;

  // Tier Logic: 
  // Level 0 + Children = Grandparent (Tier 3)
  // Level 0 + No Children = Root (Tier 3)
  // Level 1 = Parent (Tier 2)
  // Level 2+ = Child (Tier 1)
  
  const getTierInfo = () => {
    if (level === 0) {
      return { label: hasChildren ? 'Grandparent' : 'Root', tier: 3, color: 'bg-primary/10 text-primary-strong' };
    }
    if (level === 1) {
      return { label: 'Parent', tier: 2, color: 'bg-primary/10 text-primary-strong' };
    }
    return { label: 'Child', tier: 1, color: 'bg-muted text-muted-foreground' };
  };

  const tierInfo = getTierInfo();
  const progress = Math.min(sessionCount * 20, 100);

  const getIcon = () => {
    if (item.is_primary_primary) return <Crown size={18} className="text-primary-strong" />;
    if (item.type === 'alignment') return <Target size={18} className="text-primary-strong" />;
    if (item.type === 'belief') return <ShieldAlert size={18} className="text-destructive" />;
    return <Fingerprint size={18} className="text-primary-strong" />;
  };

  return (
    <div className="space-y-1">
      <div 
        className={cn(
          "flex items-center gap-3 p-3.5 rounded-xl border transition-colors group",
          level === 0 ? "bg-card border-border shadow-xs" : "bg-muted/30 border-transparent hover:border-border",
          item.is_primary_primary && "ring-2 ring-primary/15 border-primary/30 bg-primary/[0.03]"
        )}
        style={{ marginLeft: `${level * 32}px` }}
      >
        <div className="flex items-center gap-2 shrink-0">
          {hasChildren ? (
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? "Collapse" : "Expand"}
              title={isExpanded ? "Collapse" : "Expand"}
              className="w-8 h-8 rounded-xl hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
            >
              {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
            </button>
          ) : (
            <div className="w-8" />
          )}
          <div className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
            item.type === 'belief' ? "bg-destructive/10" : "bg-primary/10"
          )}>
            {getIcon()}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {item.is_primary_primary && (
              <Badge className="bg-primary/10 text-primary-strong border-none font-medium text-[11px] px-2 py-0.5 rounded-md flex items-center gap-1 shadow-none">
                <Star size={10} className="fill-current" /> Primary root
              </Badge>
            )}
            <Badge className={cn(
              "border-none font-medium text-[11px] px-2 py-0.5 rounded-md shadow-none",
              tierInfo.color,
              tierInfo.tier < 2 && "text-muted-foreground"
            )}>
              Tier {tierInfo.tier}: {tierInfo.label}
            </Badge>
            <p className={cn(
              "break-words text-[13px] font-semibold leading-snug text-foreground"
            )}>"{item.content}"</p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <StarRating 
                rating={item.muscle_test_stars || 0} 
                onRatingChange={(r) => onUpdateRating(item.id, r)}
                size={10}
              />
            </div>
            <div className="flex-1 max-w-[100px] space-y-1">
              <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                <span>Metabolized</span>
                <span>{sessionCount} {sessionCount === 1 ? "session" : "sessions"}</span>
              </div>
              <Progress value={progress} className="h-1 bg-muted [&>div]:bg-primary" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label="More actions" title="More actions" >
                <MoreHorizontal size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl border border-border p-1.5 shadow-lg bg-card">
              <DropdownMenuItem onClick={() => onProcess(item)} className="rounded-lg py-2 px-2.5 cursor-pointer flex items-center gap-2.5 text-[13px]">
                <Zap size={15} className="text-primary-strong" /> Process in identity map
              </DropdownMenuItem>
              
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">Move hierarchy</div>
              {item.parent_id && (
                <DropdownMenuItem onClick={() => onMove(item.id, null)} className="rounded-lg py-2 px-2.5 cursor-pointer flex items-center gap-2.5 text-[13px]">
                  <ArrowRight size={15} className="rotate-180" /> Move to top level
                </DropdownMenuItem>
              )}
              {allPossibleParents
                .filter(p => p.id !== item.id && p.id !== item.parent_id)
                .slice(0, 5)
                .map(parent => (
                  <DropdownMenuItem 
                    key={parent.id} 
                    onClick={() => onMove(item.id, parent.id)}
                    className="rounded-lg py-2 px-2.5 cursor-pointer flex items-center gap-2.5 truncate text-[13px]"
                  >
                    <Plus size={15} /> Under: {parent.content}
                  </DropdownMenuItem>
                ))}
              
              <DropdownMenuItem onClick={() => onDelete(item.id)} className="rounded-lg py-2 px-2.5 cursor-pointer flex items-center gap-2.5 text-[13px] text-destructive focus:text-destructive">
                <Trash2 size={15} /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          <Button 
            size="sm" 
            className="h-8 px-3 rounded-lg text-[12px] font-medium"
            onClick={() => onProcess(item)}
          >
            Process <ChevronRight size={14} className="ml-1" />
          </Button>
        </div>
      </div>

      {isExpanded && hasChildren && (
        <div className="animate-in fade-in slide-in-from-top-1 duration-300 border-l-2 border-border/50 dark:border-border ml-4">
          {children}
        </div>
      )}
    </div>
  );
};

export default FractalNode;