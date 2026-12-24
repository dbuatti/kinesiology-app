
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Mail,
  Phone,
  CalendarPlus,
  Clock,
  CreditCard,
  ArrowRight,
  Loader2,
  Mic,
  Brain,
} from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/use-toast";
import { calculateAge, getStarSign } from "@/utils/crm-utils";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import NewInfoBadge from "@/components/crm/NewInfoBadge";
import { IntakeStatusBadge } from "@/components/crm/IntakeStatusBadge";
import ClientLifecycleBadge from "@/components/crm/ClientLifecycleBadge";

interface ClientGridViewProps {
  clients: any[];
  isPrivate: boolean;
  onQuickBook: (id: string) => void;
  /** Reopen someone who was closed ("don't follow up"). */
  onReopen?: (client: any) => void;
}

const ClientGridView = ({ clients, isPrivate, onQuickBook, onReopen }: ClientGridViewProps) => {
  const navigate = useNavigate();
  const [sendingId, setSendingId] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSendOnboarding = async (client: any) => {
    if (!client.email) {
      toast({ title: "Error", description: "Client has no email address.", variant: "destructive" });
      return;
    }
    setSendingId(client.id);
    try {
      const { error } = await supabase.functions.invoke('send-manual-onboarding', {
        body: { clientId: client.id, force: true }
      });
      if (error) throw error;
      toast({ title: "Onboarding email sent", description: `Email sent to ${client.name}.` });
    } catch (err: any) {
      toast({ title: "Failed", description: err.message || "Failed to send onboarding email.", variant: "destructive" });
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {clients.map((client) => {
        const isVoice = client.kind === "voice";
        const isVoiceOnly = String(client.id).startsWith("voice:");
        const profileHref = isVoiceOnly ? `/clients/${client.id}/hub` : `/clients/${client.id}`;
        return (
        <Card
          key={client.id}
          className="hover:border-primary/30 transition-colors border border-border/60 shadow-xs rounded-xl overflow-hidden group cursor-pointer bg-card h-full"
          onClick={() => navigate(profileHref)}
        >
          <CardContent className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary-strong flex items-center justify-center text-[15px] font-semibold shrink-0">
                {client.name.charAt(0)}
              </div>
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <Badge variant="secondary" className="border-none bg-primary/10 text-primary-strong font-medium text-[11px] tabular-nums">
                    {client.session_count} sessions
                  </Badge>
                  {(client.upcoming_count ?? 0) > 0 && (
                    <Badge className="bg-primary/10 text-primary-strong border-none font-medium text-[11px] tabular-nums">
                      {client.upcoming_count} upcoming
                    </Badge>
                  )}
                </div>
                {client.lifecycle_status && client.lifecycle_status !== "active" && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span><ClientLifecycleBadge status={client.lifecycle_status} /></span>
                    </TooltipTrigger>
                    <TooltipContent>{client.lifecycle_status_reason}</TooltipContent>
                  </Tooltip>
                )}
                {client.lifecycle_status === "closed" && onReopen && (
                  <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onReopen(client); }}
                    className="text-[11px] font-medium text-primary hover:underline">Reopen</button>
                )}
                <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                  <Clock size={11} /> {client.last_session_at ? format(new Date(client.last_session_at), "MMM d") : "Never"}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {isVoice ? <Mic className="h-3.5 w-3.5 text-chart-destructive shrink-0" /> : <Brain className="h-3.5 w-3.5 text-chart-purple shrink-0" />}
                {!isVoice && (client.practices || []).some((x: string) => x !== "kinesiology") && (
                  <span title={`Also ${(client.practices || []).filter((x: string) => x !== "kinesiology").join(" and ")}`}><Mic className="h-3.5 w-3.5 text-chart-destructive shrink-0" /></span>
                )}
                <h3 className={cn(
                  "font-serif text-[18px] font-medium leading-tight tracking-[-0.01em] text-foreground group-hover:text-primary transition-colors break-words min-w-0",
                  isPrivate && "blur-sm select-none"
                )}>{client.name}</h3>
                {!isVoice && <IntakeStatusBadge client={client} />}
                <NewInfoBadge submittedAt={(client as any).onboarding_submitted_at} />
                {!isVoice && client.stripe_customer_id && (
                  <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-semibold border-primary/20 text-primary-strong bg-primary/5">
                    <CreditCard size={10} className="mr-1" /> Synced
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-medium text-muted-foreground tabular-nums">
                {client.born && <span>{calculateAge(client.born)} yrs · {getStarSign(client.born)}</span>}
                {client.born && client.last_session_at && <span className="text-muted-foreground/50">·</span>}
                {client.last_session_at && <span>Last session {format(new Date(client.last_session_at), "d MMM")}</span>}
              </div>
              {/* Voice pricing is flat per-service, not a per-student rate
                  (see CLAUDE.md) — nothing meaningful to show per row. */}
              {!isVoice && (
                <div className="flex items-center gap-1.5 flex-wrap text-[13px] font-medium">
                  {client.standard_rate === 0 ? (
                    <span className="text-primary-strong font-semibold tabular-nums">$0 · Free</span>
                  ) : client.standard_rate != null ? (
                    <span className="text-foreground font-semibold tabular-nums">${client.standard_rate}</span>
                  ) : (
                    <span className="text-muted-foreground">No rate set</span>
                  )}
                  {client.target_rate != null && client.target_rate !== client.standard_rate && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">→ target ${client.target_rate}</span>
                  )}
                </div>
              )}
              <div className="pt-1.5">
                <ActivityIndicator score={client.activity_score} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-border pt-3">
              {/* Last Contacted, not Latest BOLT — BOLT is kinesiology-only
                  clinical data (always "—" for voice, dead space), and this
                  business-relationship list benefits more from "have I
                  actually reached out" than a clinical assessment score,
                  which still lives in full on the Clinical Profile. */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Last contacted</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-foreground">{client.last_contacted_at ? format(new Date(client.last_contacted_at), "MMM d") : "Never"}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Sessions</p>
                <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-foreground">{client.session_count}</p>
              </div>
            </div>

            {(client.email || client.phone) && (
              <div className="space-y-1.5 border-t border-border pt-3">
                {client.email && (
                  <div className="flex items-center justify-between group/contact">
                    <div className={cn("flex items-center gap-2 text-[13px] font-medium text-muted-foreground min-w-0", isPrivate && "blur-[2px] select-none")}>
                      <Mail size={13} className="text-muted-foreground shrink-0" /> <span className="truncate">{client.email}</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-100 sm:opacity-0 sm:group-hover/contact:opacity-100 sm:focus-within:opacity-100 transition-opacity shrink-0 focus-visible:ring-2 focus-visible:ring-ring/40" asChild onClick={(e) => e.stopPropagation()}>
                      <a href={`mailto:${client.email}`} aria-label={`Email ${client.name}`} title={`Email ${client.name}`}><ArrowRight size={12} className="-rotate-45" /></a>
                    </Button>
                  </div>
                )}
                {client.phone && (
                  <div className="flex items-center justify-between group/contact">
                    <div className={cn("flex items-center gap-2 text-[13px] font-medium text-muted-foreground", isPrivate && "blur-[2px] select-none")}>
                      <Phone size={13} className="text-muted-foreground shrink-0" /> <span className="tabular-nums">{client.phone}</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-lg opacity-100 sm:opacity-0 sm:group-hover/contact:opacity-100 sm:focus-within:opacity-100 transition-opacity focus-visible:ring-2 focus-visible:ring-ring/40" asChild onClick={(e) => e.stopPropagation()}>
                      <a href={`tel:${client.phone}`} aria-label={`Call ${client.name}`} title={`Call ${client.name}`}><ArrowRight size={12} className="-rotate-45" /></a>
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {isVoice ? (
                  <Button variant="ghost" size="sm" className="px-2 h-8 text-primary-strong font-medium text-[12px] hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40" asChild>
                    <Link
                      to={`/clients/${client.id}/hub?prompt=${encodeURIComponent(`Find a good slot and book ${client.name.split(" ")[0]}'s next session — check their availability notes and usual pattern first.`)}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <CalendarPlus size={14} className="mr-1.5" /> Quick book
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 h-8 text-primary-strong font-medium text-[12px] hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onQuickBook(client.id); }}
                  >
                    <CalendarPlus size={14} className="mr-1.5" /> Quick book
                  </Button>
                )}
                {!isVoice && client.email && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary-strong hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40"
                        disabled={sendingId === client.id}
                        aria-label={`Send onboarding email to ${client.name}`}
                        title={`Send onboarding email to ${client.name}`}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleSendOnboarding(client); }}
                      >
                        {sendingId === client.id ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="text-xs">
                      {sendingId === client.id ? "Sending…" : "Send onboarding email"}
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
              <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                <ArrowRight size={14} />
              </div>
            </div>
          </CardContent>
        </Card>
        );
      })}
    </div>
  );
};

export default ClientGridView;

function ActivityIndicator({ score }: { score?: number }) {
  if (score == null) return null;
  const filled = Math.max(0, Math.min(5, Math.round(score / 20)));
  return (
    <div className="flex items-center gap-1" title={`Activity rating ${score}/100`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            i < filled
              ? i >= 4
                ? "bg-primary"
                : i >= 3
                  ? "bg-primary/60"
                  : "bg-primary/30"
              : "bg-border"
          )}
        />
      ))}
    </div>
  );
}
