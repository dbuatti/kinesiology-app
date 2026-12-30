
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Mail, Send,
  Phone,
  CalendarPlus,
  Clock,
  CreditCard,
  Loader2,
  Mic,
  Brain,
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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

interface ClientTableViewProps {
  clients: any[];
  isPrivate: boolean;
  onQuickBook: (id: string) => void;
  /** Reopen someone who was closed ("don't follow up"). */
  onReopen?: (client: any) => void;
}

const ClientTableView = ({ clients, isPrivate, onQuickBook, onReopen }: ClientTableViewProps) => {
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
    <div className="bg-card rounded-xl border border-border shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted/40 sticky top-0 z-10">
          <TableRow className="hover:bg-transparent border-border">
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 px-6 bg-muted/40">Client</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 bg-muted/40">Age / sign</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 bg-muted/40">Rate</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 bg-muted/40">Last session</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 bg-muted/40">Last contacted</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 text-center bg-muted/40">Total</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 text-center bg-muted/40">Upcoming</TableHead>
            <TableHead className="whitespace-nowrap font-medium text-[11px] text-muted-foreground h-10 text-right px-6 bg-muted/40">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => {
            const isVoice = client.kind === "voice";
            const isVoiceOnly = String(client.id).startsWith("voice:");
            const profileHref = isVoiceOnly ? `/clients/${client.id}/hub` : `/clients/${client.id}`;
            return (
            <TableRow key={client.id} className="hover:bg-foreground/[0.02] transition-colors group border-border">
              <TableCell className="min-w-[240px] px-6 py-3">
                <Link to={profileHref} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 text-primary-strong flex items-center justify-center text-[13px] font-semibold shrink-0">
                    {client.name.charAt(0)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isVoice ? <Mic className="h-3.5 w-3.5 text-chart-destructive shrink-0" /> : <Brain className="h-3.5 w-3.5 text-chart-purple shrink-0" />}
                      {!isVoice && (client.practices || []).some((x: string) => x !== "kinesiology") && (
                        <span title={`Also ${(client.practices || []).filter((x: string) => x !== "kinesiology").join(" and ")}`}><Mic className="h-3.5 w-3.5 text-chart-destructive shrink-0" /></span>
                      )}
                      <span className={cn(
                        "font-serif text-[15px] font-medium leading-tight tracking-[-0.01em] text-foreground group-hover:text-primary transition-colors",
                        isPrivate && "blur-sm select-none"
                      )}>{client.name}</span>
                      <IntakeStatusBadge client={client} />
                      <NewInfoBadge submittedAt={(client as any).onboarding_submitted_at || (client as any).voice_onboarding_submitted_at} />
                      {!isVoice && client.stripe_customer_id && (
                        <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-semibold border-primary/20 text-primary-strong bg-primary/5">
                          <CreditCard size={10} className="mr-1" /> Synced
                        </Badge>
                      )}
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
                    </div>
                    <span className={cn("text-[11px] text-muted-foreground font-medium truncate max-w-[280px]", isPrivate && "blur-[2px] select-none")} title={client.email || undefined}>{client.email || 'No email recorded'}</span>
                    <ActivityIndicator score={client.activity_score} />
                  </div>
                </Link>
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-[13px] font-medium text-foreground tabular-nums">{client.born ? `${calculateAge(client.born)} yrs` : "-"}</span>
                  {client.born && (
                    <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                      <Clock size={11} /> {getStarSign(client.born)}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {/* Voice pricing is flat per-service, not a per-student rate
                    (see CLAUDE.md) — nothing meaningful to show per row. */}
                {isVoice ? (
                  <span className="text-[13px] text-muted-foreground">—</span>
                ) : client.standard_rate === 0 ? (
                  <span className="text-[13px] font-semibold text-primary-strong tabular-nums">$0 · Free</span>
                ) : client.standard_rate != null ? (
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-foreground tabular-nums">${client.standard_rate}</span>
                    {client.target_rate != null && client.target_rate !== client.standard_rate && (
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">→ target ${client.target_rate}</span>
                    )}
                  </div>
                ) : (
                  <span className="whitespace-nowrap text-[13px] text-muted-foreground">No rate</span>
                )}
              </TableCell>
              <TableCell>
                <div className={cn("flex items-center gap-2 whitespace-nowrap text-[13px] tabular-nums", client.last_session_at ? "text-foreground/80" : "text-muted-foreground")}>
                  {client.last_session_at ? format(new Date(client.last_session_at), "d MMM yyyy") : "Never"}
                </div>
              </TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-[13px] tabular-nums text-muted-foreground">
                  {client.last_contacted_at ? format(new Date(client.last_contacted_at), "d MMM yyyy") : "Never"}
                </span>
              </TableCell>
              <TableCell className="text-center">
                <span className="text-[13px] font-medium tabular-nums text-foreground">{client.session_count}</span>
              </TableCell>
              <TableCell className="text-center">
                {(client.upcoming_count ?? 0) > 0 ? (
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary/10 px-2 text-[11px] font-semibold tabular-nums text-primary-strong">{client.upcoming_count}</span>
                ) : (
                  <span className="text-[13px] text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-right px-6">
                <div className="flex items-center justify-end gap-1 opacity-100 sm:opacity-70 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                  {client.email && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40" asChild>
                          <a href={`mailto:${client.email}`} aria-label={`Email ${client.name}`} title={`Email ${client.name}`}><Mail size={16} /></a>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">Email client</TooltipContent>
                    </Tooltip>
                  )}
                  {client.phone && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40" asChild>
                          <a href={`tel:${client.phone}`} aria-label={`Call ${client.name}`} title={`Call ${client.name}`}><Phone size={16} /></a>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">Call client</TooltipContent>
                    </Tooltip>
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
                          {sendingId === client.id ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">
                        {sendingId === client.id ? "Sending…" : "Send onboarding email"}
                      </TooltipContent>
                    </Tooltip>
                  )}
                  {isVoice ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary-strong hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40" asChild>
                          <Link
                            to={`/clients/${client.id}/hub?prompt=${encodeURIComponent(`Find a good slot and book ${client.name.split(" ")[0]}'s next session — check their availability notes and usual pattern first.`)}`}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Quick book ${client.name} via assistant`}
                            title={`Quick book ${client.name} via assistant`}
                          >
                            <CalendarPlus size={16} />
                          </Link>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">Quick book via assistant</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary-strong hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/40"
                          aria-label={`Quick book ${client.name}`}
                          title={`Quick book ${client.name}`}
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onQuickBook(client.id); }}
                        >
                          <CalendarPlus size={16} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">Quick book session</TooltipContent>
                    </Tooltip>
                  )}
                  <Link to={profileHref} className="hidden 2xl:block">
                    <Button variant="outline" size="sm" className="h-8 rounded-lg font-medium text-[12px] border-border hover:bg-muted ml-1 focus-visible:ring-2 focus-visible:ring-ring/40">View profile</Button>
                  </Link>
                </div>
              </TableCell>
            </TableRow>
            );
          })}
        </TableBody>
      </Table>
      </div>
    </div>
  );
};

export default ClientTableView;

function ActivityIndicator({ score }: { score?: number }) {
  if (score == null) return null;
  const filled = Math.max(0, Math.min(5, Math.round(score / 20)));
  return (
    <div className="flex items-center gap-1 mt-1" title={`Activity rating ${score}/100`}>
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
