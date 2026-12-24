import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Bell, Calendar, Clock, CheckCircle, AlertCircle, Loader2, Send, RefreshCw, Mail } from "lucide-react";
import { format, addDays } from "date-fns";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import { cn } from "@/lib/utils";
import { extractFnError } from "@/lib/function-error";

interface ReminderStats {
  total: number;
  sent: number;
  failed: number;
  lastSent?: string;
}

interface CalendarReminderPanelProps {
  onReminderSent?: (stats: ReminderStats) => void;
}

export default function CalendarReminderPanel({ onReminderSent }: CalendarReminderPanelProps) {
  const { session } = useAuth();
  const [stats, setStats] = useState<ReminderStats>({ total: 0, sent: 0, failed: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isTestSending, setIsTestSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<Date | null>(null);

  // Fetch reminder statistics
  const fetchStats = async () => {
    if (!session?.user?.id) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Get appointments that need reminders
      const today = new Date().toISOString().split("T")[0];
      const nextWeek = addDays(new Date(), 7).toISOString().split("T")[0];
      
      // FNH appointments needing reminders this week.
      const { data: appointments, error: apptError } = await supabase
        .from("appointments")
        .select("id, reminder_sent, reminder_sent_at")
        .gte("date", today)
        .lte("date", nextWeek)
        .eq("status", "Scheduled");

      if (apptError) throw apptError;

      // Voice/piano lessons this week (the send covers these too, so the stats must as well).
      const { data: voice } = await supabase
        .from("voice_bookings")
        .select("id, reminder_sent, reminder_sent_at, status")
        .gte("lesson_date", today)
        .lte("lesson_date", nextWeek);

      const activeVoice = (voice || []).filter(
        (v) => !String(v.status || "").toLowerCase().includes("cancel"),
      );

      const rows = [...(appointments || []), ...activeVoice];
      const total = rows.length;
      const sent = rows.filter((r) => r.reminder_sent).length;
      const failed = 0; // Unsent rows are pending, not failed — failures surface in logs.
      const lastSent = rows
        .filter((r) => r.reminder_sent_at)
        .map((r) => r.reminder_sent_at)
        .sort()
        .pop();
      
      const newStats: ReminderStats = {
        total,
        sent,
        failed,
        lastSent,
      };
      
      setStats(newStats);
      setLastRun(lastSent ? new Date(lastSent) : null);
      onReminderSent?.(newStats);
      
    } catch (err: any) {
      console.error("Error fetching reminder stats:", err);
      setError(err.message || "Failed to fetch reminder statistics");
    } finally {
      setIsLoading(false);
    }
  };

  // Send reminders
  const sendReminders = async () => {
    if (!session?.user?.id) return;
    
    setIsSending(true);
    setError(null);
    
    try {
      const { data: result, error: fnError } = await supabase.functions.invoke(
        "send-session-reminders",
        { body: {} }
      );

      if (fnError) throw new Error(await extractFnError(fnError, "Failed to send reminders"));

      showSuccess(`Reminders sent: ${result.result.success} successful, ${result.result.failed} failed`);

      // Refresh stats after sending
      await fetchStats();

    } catch (err: any) {
      console.error("Error sending reminders:", err);
      showError(err.message || "Failed to send reminders");
      setError(err.message || "Failed to send reminders");
    } finally {
      setIsSending(false);
    }
  };

  // Send test/debug email to the current user
  const sendTestEmail = async () => {
    if (!session?.user?.id) return;
    
    setIsTestSending(true);
    setError(null);
    
    try {
      const { error: fnError } = await supabase.functions.invoke(
        "send-session-reminders",
        { body: { debug: true } }
      );

      if (fnError) throw new Error(await extractFnError(fnError, "Failed to send test email"));

      showSuccess(`Test email sent to ${session.user.email}`);

    } catch (err: any) {
      console.error("Error sending test email:", err);
      showError(err.message || "Failed to send test email");
      setError(err.message || "Failed to send test email");
    } finally {
      setIsTestSending(false);
    }
  };

  // Load stats on mount
  useEffect(() => {
    fetchStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [session?.user?.id]);

  const pending = Math.max(0, stats.total - stats.sent);

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight text-foreground">Session reminders</h3>
            <p className="text-[11px] text-muted-foreground">A gentle nudge before the week ahead</p>
          </div>
        </div>
        {pending > 0 && (
          <Badge className="shrink-0 rounded-full border-none bg-warning/10 text-warning-strong font-semibold px-2.5 py-0.5">
            {pending} to send
          </Badge>
        )}
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card">
        <div className="px-3 py-3 text-center">
          <div className="font-serif text-xl font-medium tabular-nums text-foreground">{stats.total}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">This week</div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="font-serif text-xl font-medium tabular-nums text-primary-strong">{stats.sent}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Reminded</div>
        </div>
        <div className="px-3 py-3 text-center">
          <div className="font-serif text-xl font-medium tabular-nums text-warning-strong">{pending}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Pending</div>
        </div>
      </div>

      {/* Last run info */}
      {lastRun && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>Last sent {format(lastRun, "MMM d, h:mm a")}</span>
        </div>
      )}

      {/* Error display */}
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-[11px]">{error}</AlertDescription>
        </Alert>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          onClick={sendReminders}
          disabled={isSending || isTestSending || stats.total === 0}
          className="flex-1 h-9 rounded-xl text-[13px] font-medium"
          size="sm"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Send className="h-4 w-4 mr-2" />
          )}
          {isSending ? "Sending…" : "Send reminders"}
        </Button>
        <Button
          onClick={fetchStats}
          disabled={isLoading || isSending || isTestSending}
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl"
          aria-label="Refresh reminder stats"
          title="Refresh reminder stats"
        >
          <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
        </Button>
      </div>

      {/* Test Email Button */}
      <Button
        onClick={sendTestEmail}
        disabled={isSending || isTestSending}
        variant="ghost"
        size="sm"
        className="w-full text-[11px] rounded-lg text-muted-foreground"
      >
        {isTestSending ? (
          <Loader2 className="h-3 w-3 mr-2 animate-spin" />
        ) : (
          <Mail className="h-3 w-3 mr-2" />
        )}
        Send a test to myself ({session?.user?.email})
      </Button>

      {/* Info */}
      <div className="space-y-1 pt-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3 w-3 text-warning" />
          <span>Covers FNH + voice sessions in the next 7 days</span>
        </div>
        <div className="flex items-center gap-1.5">
          <CheckCircle className="h-3 w-3 text-primary-strong" />
          <span>Sends automatically every Sunday at 4pm</span>
        </div>
      </div>
    </div>
  );
}