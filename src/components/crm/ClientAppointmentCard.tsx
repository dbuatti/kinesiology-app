import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { ArrowRight, Calendar, ChevronDown, Clock, LayoutGrid, Loader2, QrCode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Appointment } from "@/types/crm";
import type { ClientGridData } from "@/hooks/useClientGridData";
import { GridSessionChips } from "./GridSessionChips";
import PathwayReflexStimGridSummary from "./PathwayReflexStimGridSummary";
import { PaymentStatusBadge } from "./PaymentStatusBadge";

interface ClientAppointmentCardProps {
  app: Appointment;
  grid?: ClientGridData;
  showTag?: boolean;
  generatingLink: string | null;
  onGeneratePaymentLink: (e: MouseEvent, app: Appointment) => void;
}

export const ClientAppointmentCard = ({
  app,
  grid,
  showTag,
  generatingLink,
  onGeneratePaymentLink,
}: ClientAppointmentCardProps) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="group">
      <Card className="hover:border-primary/30 transition-colors border-border/60 bg-card rounded-xl overflow-hidden">
        <Link to={`/appointments/${app.id}`} className="block no-underline">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2.5 flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Badge variant="secondary" className="font-medium bg-muted text-muted-foreground tabular-nums">
                    {app.display_id || app.id.slice(0, 8)}
                  </Badge>
                  <span className="font-serif text-[18px] font-medium leading-tight tracking-[-0.01em] text-foreground group-hover:text-primary transition-colors">
                    {app.name || format(app.date, "MMM d, yyyy")}
                  </span>
                  {showTag && <Badge className="bg-muted text-primary-strong hover:bg-muted border-none">{app.tag}</Badge>}
                </div>
                <div className="flex items-center gap-3 flex-wrap text-[13px] text-muted-foreground font-medium">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <Calendar size={14} className="text-primary" /> {format(app.date, showTag ? "EEEE, MMM d" : "MMM d")}
                  </span>
                  {showTag && (
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Clock size={14} className="text-primary" /> {format(app.date, "h:mm a")}
                    </span>
                  )}
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-medium",
                    app.status === 'Completed' ? "bg-primary/10 text-primary-strong" : "bg-muted text-muted-foreground"
                  )}>
                    {app.status}
                  </span>
                  <PaymentStatusBadge
                    paid={app.payment_received}
                    isPaidService={app.is_paid}
                    priceAmount={app.price_amount}
                    paymentMethod={app.payment_method}
                    status={app.status}
                    size="sm"
                  />
                </div>
                <GridSessionChips grid={grid} />
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-2 md:shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setExpanded(v => !v); }}
                  className={cn(
                    "h-9 px-3 rounded-lg text-[12px] font-medium border-border text-muted-foreground",
                    expanded && "bg-primary/10 text-primary-strong border-primary/30"
                  )}
                  title="Show this session's grid summary (reflexes, stims, and nerve inhibitions)"
                >
                  <LayoutGrid size={13} className="mr-1.5" />
                  Grid summary
                  {grid?.activeCount ? ` · ${grid.activeCount}` : ""}
                  <ChevronDown size={13} className={cn("ml-1 transition-transform", expanded && "rotate-180")} />
                </Button>
                {app.is_paid && !app.payment_received && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-primary/30 text-primary-strong hover:bg-primary/10 rounded-lg h-9 px-3 font-medium text-[12px]"
                    onClick={(e) => onGeneratePaymentLink(e, app)}
                    disabled={generatingLink === app.id}
                  >
                    {generatingLink === app.id ? <Loader2 size={14} className="animate-spin mr-2" /> : <QrCode size={14} className="mr-2" />}
                    Generate link
                  </Button>
                )}
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                  <ArrowRight size={16} />
                </div>
              </div>
            </div>
          </CardContent>
        </Link>

        {expanded && (
          <div className="px-4 pb-4 sm:px-5 sm:pb-5">
            <PathwayReflexStimGridSummary checked={grid?.checked ?? {}} muscleState={grid?.muscleState} />
          </div>
        )}
      </Card>
    </div>
  );
};

export default ClientAppointmentCard;
