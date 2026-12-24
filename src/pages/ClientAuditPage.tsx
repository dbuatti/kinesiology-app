
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { setPersonClosed } from "@/lib/people";
import { supabase } from "@/integrations/supabase/client";
import { showSuccess, showError } from "@/utils/toast";
import AppLayout from "@/components/crm/AppLayout";
import PageHeader from "@/components/shared/PageHeader";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  Filter,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  DollarSign,
  Users,
  Calendar,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  Info,
  FileText,
  RotateCcw,
  Sliders,
  Send,
  Trash2,
  CalendarCheck,
  X,
  Target,
  Loader2,
  Wand2,
  Columns,
  Inbox,
} from "lucide-react";
import { formatDistanceToNow, startOfWeek, endOfWeek, startOfMonth } from "date-fns";
import { Client, Appointment } from "@/types/crm";
import QuickBookDialog from "@/components/crm/QuickBookDialog";
import { ClientRow, ClientRowMobileCard } from "@/components/crm/settings/ClientRow";
import TimetableVisualizer from "@/components/crm/settings/TimetableVisualizer";
import RoadmapTasks from "@/components/crm/settings/RoadmapTasks";

/** Supabase PostgrestErrors are plain objects with a message, not Error instances. */
const errorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object" && err !== null && "message" in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
};

interface ClientWithAppointments extends Client {
  appointments: Appointment[];
  lastSeenDate: Date | null;
  preferredTimeAnalyzed: { text: string; isLowData: boolean };
  followUpStatus: "Booked" | "Needs Follow-up" | "No Future Bookings";
}

const RATE_OPTIONS = [
  { label: "Free", value: 0 },
  { label: "$30", value: 30 },
  { label: "$50", value: 50 },
  { label: "$70", value: 70 },
  { label: "$80", value: 80 },
  { label: "$90", value: 90 },
  { label: "$95", value: 95 },
  { label: "$100", value: 100 },
  { label: "$120", value: 120 },
  { label: "$150", value: 150 },
  { label: "Custom", value: -1 }
];

const STATIC_ROADMAP = [
  {
    phase: "Phase 1 · Now → Q3 2026",
    title: "Bring $30 clients to $50",
    description: "Use the Contact button on the Rates tab to send the rate increase email. Target anyone on $30 first — it's the smallest jump and easiest conversation."
  },
  {
    phase: "Phase 2 · Q1 2027",
    title: "Bring $50–$80 clients to $100",
    description: "Set their Target rate in the Rates tab, send the notification email, and confirm the upgrade once they acknowledge. Use the Session Packages strategy to soften the transition."
  },
  {
    phase: "Phase 3 · Q3 2027",
    title: "Bring $100 clients to $120",
    description: "At this stage most clients will expect incremental increases. Offer a 5-session package at $550 as an alternative to smooth the jump."
  },
  {
    phase: "Phase 4 · Q4 2027",
    title: "Everyone at $150 · New clients start here",
    description: "All active clients transition to $150. Every new client onboards at this rate from day one."
  }
];

const STATIC_STRATEGIES = [
  {
    title: "Session Packages",
    description: "5 sessions for $650 (instead of $750 individually). Clients get a small saving; you get upfront commitment and smoother rate transitions."
  },
  {
    title: "Between-Session Support",
    description: "Email check-ins, custom homework, and integration worksheets make the work feel ongoing — not just 60 minutes once a fortnight. This is your clearest value differentiator."
  },
  {
    title: "Document Your Wins",
    description: "Log client breakthroughs in the Wins Vault. When clients ask about the rate change, you can point to concrete outcomes from your work together."
  },
  {
    title: "Specialist Positioning",
    description: "You use Cranial Nerve, Primitive Reflex, Heart Wall, and Identity protocols that most practitioners don't have. Mention your specialist training when clients query rates — it's a legitimate reason."
  }
];

const AUDIT_TABS = [
  { id: "rates", label: "Rates" },
  { id: "timetable", label: "Timetable" },
  { id: "salary", label: "Rate simulator" },
  { id: "suggestions", label: "AI Roadmap" },
];

// `tabs` picks which sections to show: Client audit (/audit) is the per-client
// work (rates & recency, preferred times, AI roadmap); Money → Planning shows
// just the salary simulator. (Its old Financials tab is now the Money overview.)
export function ClientAuditTool({
  tabs = ["rates", "timetable", "salary", "suggestions"],
  title = "Rates & audit",
  subtitle = "Rates and recency per client, preferred times, and AI pricing suggestions.",
  showSummary = true,
}: { tabs?: string[]; title?: string; subtitle?: string; showSummary?: boolean } = {}) {
  const [clients, setClients] = useState<ClientWithAppointments[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "lastSeen" | "rate" | "age">("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [filterRate, setFilterRate] = useState<string>("all");
  const [filterFollowUp, setFilterFollowUp] = useState<string>("all");
  const [compactRows, setCompactRows] = useState(false);
  const visibleTabs = AUDIT_TABS.filter((t) => tabs.includes(t.id));
  const [auditTab, setAuditTab] = useState(visibleTabs[0]?.id ?? "rates");

  // Collapsible sections state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({
    lastMonth: false,
    oneToThreeMonths: false,
    threePlusMonths: false,
  });

  // Preferred Time Override Modal State
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientWithAppointments | null>(null);
  const [overrideTimeValue, setOverrideTimeValue] = useState("");

  // Custom Rate Modal State
  const [isCustomRateModalOpen, setIsCustomRateModalOpen] = useState(false);
  const [customRateValue, setCustomRateValue] = useState("");

  // Quick Booking Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingClientId, setBookingClientId] = useState<string | null>(null);

  // Simulator State
  const [targetRate, setTargetRate] = useState(100);
  const [simulatorClients, setSimulatorClients] = useState(25);
  const [simulatorFrequency, setSimulatorFrequency] = useState(1.5);

  // Salary Simulator State
  const [isSandboxActive, setIsSandboxActive] = useState(false);
  const [globalSimRate, setGlobalSimRate] = useState(150);
  const [globalSimFrequency, setGlobalSimFrequency] = useState(1.5);
  const [clientOverrides, setClientOverrides] = useState<Record<string, { rate?: number; frequency?: number; active?: boolean }>>({});

  // AI Suggestions State
  const [aiSuggestions, setAiSuggestions] = useState<{
    summary: string;
    roadmap: { phase: string; title: string; description: string }[];
    strategies: { title: string; description: string }[];
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastAnalyzed, setLastAnalyzed] = useState<string | null>(null);

  // NEW FEATURES STATE
  const [selectedWeeklyClients, setSelectedWeeklyClients] = useState<string[]>([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);

  useEffect(() => {
    fetchData();
    
    // Load cached AI suggestions
    const cached = localStorage.getItem("rk_client_audit_suggestions");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setAiSuggestions(parsed.suggestions);
        setLastAnalyzed(parsed.lastAnalyzed);
      } catch (e) {
        console.error("Failed to parse cached audit suggestions", e);
      }
    }

    const cachedWeeklyClients = localStorage.getItem("rk_selected_weekly_clients");
    if (cachedWeeklyClients) setSelectedWeeklyClients(JSON.parse(cachedWeeklyClients));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch clients
      const { data: clientsData, error: clientsError } = await supabase
        .from("clients")
        .select("*")
        .contains("practices", ["kinesiology"])
        .or('is_practitioner.eq.false,is_practitioner.is.null')
        .order("name", { ascending: true });

      if (clientsError) throw clientsError;

      // Fetch appointments
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from("appointments")
        .select("id, client_id, date, status, price_amount, is_paid, payment_received")
        .neq("status", "Cancelled")
        .order("date", { ascending: false });

      if (appointmentsError) throw appointmentsError;

      // Filter out practitioner self-profiles and test/bot accounts
      const filteredRawClients = (clientsData || []).filter(
        (client) => 
          client.name !== "Daniele Buatti" && 
          client.pronouns !== "Test/Bot" && 
          client.is_practitioner !== true
      );

      // Migrate localStorage data to database if present
      const cachedTargetRates = localStorage.getItem("rk_client_target_rates");
      const cachedRateUpdatedDates = localStorage.getItem("rk_client_rate_updated_dates");
      const cachedReengagementTags = localStorage.getItem("rk_client_reengagement_tags");

      if (cachedTargetRates || cachedRateUpdatedDates || cachedReengagementTags) {
        const targetRatesMap = cachedTargetRates ? JSON.parse(cachedTargetRates) : {};
        const rateUpdatedDatesMap = cachedRateUpdatedDates ? JSON.parse(cachedRateUpdatedDates) : {};
        const reengagementTagsMap = cachedReengagementTags ? JSON.parse(cachedReengagementTags) : {};

        for (const client of filteredRawClients) {
          const updates: { target_rate?: number; rate_updated_at?: string; reengagement_tag?: string } = {};
          if (targetRatesMap[client.id] && !client.target_rate) {
            updates.target_rate = targetRatesMap[client.id];
          }
          if (rateUpdatedDatesMap[client.id] && !client.rate_updated_at) {
            updates.rate_updated_at = rateUpdatedDatesMap[client.id];
          }
          if (reengagementTagsMap[client.id] && !client.reengagement_tag) {
            updates.reengagement_tag = reengagementTagsMap[client.id];
          }

          if (Object.keys(updates).length > 0) {
            await supabase
              .from("clients")
              .update(updates)
              .eq("id", client.id);
            
            // Update local object
            Object.assign(client, updates);
          }
        }

        // Clear localStorage so we don't run this again
        localStorage.removeItem("rk_client_target_rates");
        localStorage.removeItem("rk_client_rate_updated_dates");
        localStorage.removeItem("rk_client_reengagement_tags");
      }

      const processedClients: ClientWithAppointments[] = filteredRawClients.map((client) => {
        const clientApps = (appointmentsData || []).filter(
          (app) => app.client_id === client.id
        );

        const now = new Date();
        // Sort appointments by date descending
        const sortedApps = [...clientApps].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );

        // Find last seen date (past appointments only)
        const pastApps = sortedApps.filter((app) => new Date(app.date) <= now);
        const lastSeenDate = pastApps.length > 0 ? new Date(pastApps[0].date) : null;

        // Find future appointments
        const futureApps = sortedApps.filter((app) => new Date(app.date) > now);
        const hasFuture = futureApps.length > 0;

        // Determine follow-up status
        let followUpStatus: "Booked" | "Needs Follow-up" | "No Future Bookings" = "No Future Bookings";
        if (hasFuture) {
          followUpStatus = "Booked";
        } else if (lastSeenDate) {
          const diffDays = Math.floor((now.getTime() - lastSeenDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= 30) {
            followUpStatus = "Needs Follow-up";
          }
        }

        // Analyze preferred time
        const preferredTimeAnalyzed = analyzePreferredTime(clientApps);

        return {
          ...client,
          appointments: clientApps,
          lastSeenDate,
          preferredTimeAnalyzed,
          followUpStatus,
        };
      });

      setClients(processedClients);
      
      // Set initial simulator values based on actual data if available
      if (processedClients.length > 0) {
        setSimulatorClients(processedClients.filter(c => {
          if (!c.lastSeenDate) return false;
          const diffDays = (new Date().getTime() - c.lastSeenDate.getTime()) / (1000 * 60 * 60 * 24);
          return diffDays <= 90;
        }).length || 15);
        
        const avgRate = processedClients.reduce((acc, c) => acc + (c.standard_rate || 50), 0) / processedClients.length;
        setTargetRate(Math.max(Math.round(avgRate), 50));
      }
    } catch (error) {
      console.error("Error fetching client audit data:", error);
      showError("Failed to load client audit data.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSuggestions = async () => {
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-client-audit', {
        body: { clients }
      });

      if (error) throw error;

      setAiSuggestions(data);
      const nowStr = new Date().toISOString();
      setLastAnalyzed(nowStr);

      localStorage.setItem("rk_client_audit_suggestions", JSON.stringify({
        suggestions: data,
        lastAnalyzed: nowStr
      }));

      showSuccess("AI Audit Suggestions generated successfully!");
    } catch (err) {
      console.error("Error generating audit suggestions:", err);
      showError(errorMessage(err, "Failed to generate AI suggestions."));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzePreferredTime = (appointments: Array<{ date?: string | Date | null }>) => {
    if (!appointments || appointments.length === 0) {
      return { text: "No data", isLowData: true };
    }

    const days = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
    const dayCounts: Record<number, number> = {};
    const hourCounts: Record<number, number> = {};

    appointments.forEach((app) => {
      const d = new Date(app.date);
      const day = d.getDay();
      const hour = d.getHours();

      dayCounts[day] = (dayCounts[day] || 0) + 1;
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    let maxDay = 0;
    let maxDayCount = 0;
    Object.entries(dayCounts).forEach(([day, count]) => {
      if (count > maxDayCount) {
        maxDayCount = count;
        maxDay = parseInt(day);
      }
    });

    let maxHour = 10; // default to 10 AM
    let maxHourCount = 0;
    Object.entries(hourCounts).forEach(([hour, count]) => {
      if (count > maxHourCount) {
        maxHourCount = count;
        maxHour = parseInt(hour);
      }
    });

    const ampm = maxHour >= 12 ? "PM" : "AM";
    const displayHour = maxHour % 12 === 0 ? 12 : maxHour % 12;
    const timeStr = `${days[maxDay]} at ${displayHour}:00 ${ampm}`;

    return {
      text: timeStr,
      isLowData: appointments.length < 3,
    };
  };

  const getClientAge = (bornStr: string | Date | null) => {
    if (!bornStr) return "N/A";
    try {
      const born = new Date(bornStr);
      if (isNaN(born.getTime())) return "N/A";
      const ageDifMs = Date.now() - born.getTime();
      const ageDate = new Date(ageDifMs);
      return Math.abs(ageDate.getUTCFullYear() - 1970);
    } catch {
      return "N/A";
    }
  };

  const handleRateChange = async (clientId: string, rateValue: number) => {
    if (rateValue === -1) {
      // Custom rate selected
      const client = clients.find(c => c.id === clientId);
      if (client) {
        setSelectedClient(client);
        setCustomRateValue(client.standard_rate?.toString() || "");
        setIsCustomRateModalOpen(true);
      }
      return;
    }

    const todayStr = new Date().toISOString();

    // Optimistic UI update
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, standard_rate: rateValue, rate_updated_at: todayStr } : c));

    try {
      const { error } = await supabase
        .from("clients")
        .update({ standard_rate: rateValue, rate_updated_at: todayStr })
        .eq("id", clientId);

      if (error) throw error;
      showSuccess("Standard rate updated successfully.");
    } catch (error) {
      console.error("Error updating rate:", error);
      showError("Failed to update standard rate.");
      fetchData();
    }
  };

  const handleSaveCustomRate = async () => {
    if (!selectedClient) return;
    const rateNum = parseFloat(customRateValue);
    if (isNaN(rateNum) || rateNum < 0) {
      showError("Please enter a valid positive number.");
      return;
    }

    const todayStr = new Date().toISOString();

    // Optimistic UI update
    setClients(prev => prev.map(c => c.id === selectedClient.id ? { ...c, standard_rate: rateNum, rate_updated_at: todayStr } : c));
    setIsCustomRateModalOpen(false);

    try {
      const { error } = await supabase
        .from("clients")
        .update({ standard_rate: rateNum, rate_updated_at: todayStr })
        .eq("id", selectedClient.id);

      if (error) throw error;
      showSuccess(`Custom rate of $${rateNum} set successfully.`);
    } catch (error) {
      console.error("Error saving custom rate:", error);
      showError("Failed to save custom rate.");
      fetchData();
    }
  };

  const handleOpenOverrideModal = (client: ClientWithAppointments) => {
    setSelectedClient(client);
    setOverrideTimeValue(client.preferred_time || "");
    setIsOverrideModalOpen(true);
  };

  const handleSaveOverride = async () => {
    if (!selectedClient) return;

    // Optimistic UI update
    setClients(prev => prev.map(c => c.id === selectedClient.id ? { ...c, preferred_time: overrideTimeValue || null } : c));
    setIsOverrideModalOpen(false);

    try {
      const { error } = await supabase
        .from("clients")
        .update({ preferred_time: overrideTimeValue || null })
        .eq("id", selectedClient.id);

      if (error) throw error;
      showSuccess("Preferred time override updated successfully.");
    } catch (error) {
      console.error("Error saving preferred time override:", error);
      showError("Failed to save preferred time override.");
      fetchData();
    }
  };

  const toggleSection = (section: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // NEW FEATURES HANDLERS
  const handleSetTargetRate = async (clientId: string, rate: number) => {
    // Optimistic UI update
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, target_rate: rate } : c));

    try {
      const { error } = await supabase
        .from("clients")
        .update({ target_rate: rate })
        .eq("id", clientId);

      if (error) throw error;
      showSuccess("Target rate updated.");
    } catch (error) {
      console.error("Error updating target rate:", error);
      showError("Failed to update target rate.");
      fetchData();
    }
  };

  const handleSetRateUpdatedDate = async (clientId: string, dateStr: string) => {
    // Optimistic UI update
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, rate_updated_at: dateStr } : c));

    try {
      const { error } = await supabase
        .from("clients")
        .update({ rate_updated_at: dateStr })
        .eq("id", clientId);

      if (error) throw error;
    } catch (error) {
      console.error("Error updating rate updated date:", error);
    }
  };

  const handleSetClosed = async (clientId: string, closed: boolean) => {
    const ok = await setPersonClosed({ id: clientId }, closed);
    if (!ok) { showError("Couldn't update follow-up status."); return; }
    setClients(prev => prev.map(c => c.id === clientId ? { ...c, lifecycle_status: closed ? "closed" : null, lifecycle_status_manual: closed } : c));
    showSuccess(closed ? "Closed — won't show in Follow-up." : "Reopened.");
  };

  const handleToggleWeeklyClient = (clientId: string) => {
    setSelectedWeeklyClients(prev => {
      const updated = prev.includes(clientId)
        ? prev.filter(id => id !== clientId)
        : [...prev, clientId];
      localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
      return updated;
    });
  };

  const handleClearWeeklyClients = () => {
    setSelectedWeeklyClients([]);
    localStorage.removeItem("rk_selected_weekly_clients");
    showSuccess("Weekly booking simulator cleared.");
  };

  const [showEmailConfirm, setShowEmailConfirm] = useState(false);
  const [emailConfirmCount, setEmailConfirmCount] = useState(0);

  // BULK ACTIONS HANDLERS
  const handleBulkSetTargetRate = async (rate: number) => {
    if (selectedWeeklyClients.length === 0) return;
    setBulkActionLoading(true);
    try {
      const { error } = await supabase
        .from("clients")
        .update({ target_rate: rate })
        .in("id", selectedWeeklyClients);

      if (error) throw error;
      
      setClients(prev => prev.map(c => selectedWeeklyClients.includes(c.id) ? { ...c, target_rate: rate } : c));
      showSuccess(`Successfully set target rate to $${rate} for ${selectedWeeklyClients.length} clients.`);
    } catch {
      showError("Failed to apply bulk target rate.");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkSetClosed = async (closed: boolean) => {
    if (selectedWeeklyClients.length === 0) return;
    setBulkActionLoading(true);
    try {
      const results = await Promise.all(selectedWeeklyClients.map((id) => setPersonClosed({ id }, closed)));
      const ids = selectedWeeklyClients.filter((_, k) => results[k]);
      setClients(prev => prev.map(c => ids.includes(c.id) ? { ...c, lifecycle_status: closed ? "closed" : null, lifecycle_status_manual: closed } : c));
      showSuccess(`${closed ? "Closed" : "Reopened"} ${ids.length} ${ids.length === 1 ? "client" : "clients"}.`);
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkSendOnboardingClick = () => {
    if (selectedWeeklyClients.length === 0) return;
    const clientsWithEmail = clients.filter(c => selectedWeeklyClients.includes(c.id) && c.email);
    if (clientsWithEmail.length === 0) {
      showError("None of the selected clients have a valid email address.");
      return;
    }
    setEmailConfirmCount(clientsWithEmail.length);
    setShowEmailConfirm(true);
  };

  const executeSendEmails = async () => {
    if (selectedWeeklyClients.length === 0) return;
    setShowEmailConfirm(false);
    const clientsWithEmail = clients.filter(c => selectedWeeklyClients.includes(c.id) && c.email);
    if (clientsWithEmail.length === 0) return;

    setBulkActionLoading(true);
    let successCount = 0;
    try {
      for (const client of clientsWithEmail) {
        try {
          const { error } = await supabase.functions.invoke('send-manual-onboarding', {
            body: { clientId: client.id, force: true }
          });
          if (error) throw error;
          successCount++;
        } catch (err) {
          console.error(`Failed to send onboarding to ${client.name}: ${err}`);
        }
      }
      showSuccess(`Successfully sent onboarding emails to ${successCount} of ${clientsWithEmail.length} clients.`);
    } catch {
      showError("Failed to complete bulk onboarding dispatch.");
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Filter and Sort Clients
  const filteredClients = clients.filter((client) => {
    const matchesSearch = client.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesRate = true;
    if (filterRate !== "all") {
      if (filterRate === "free") {
        matchesRate = client.standard_rate === 0;
      } else if (filterRate === "custom") {
        const standardValues = [0, 30, 50, 70, 80, 90, 95, 100, 120, 150];
        matchesRate = client.standard_rate !== null && client.standard_rate !== undefined && !standardValues.includes(client.standard_rate);
      } else {
        matchesRate = client.standard_rate === parseInt(filterRate);
      }
    }

    let matchesFollowUp = true;
    if (filterFollowUp !== "all") {
      matchesFollowUp = client.followUpStatus === filterFollowUp;
    }

    return matchesSearch && matchesRate && matchesFollowUp;
  });

  const sortedClients = [...filteredClients].sort((a, b) => {
    let comparison = 0;
    if (sortBy === "name") {
      comparison = a.name.localeCompare(b.name);
    } else if (sortBy === "lastSeen") {
      const timeA = a.lastSeenDate ? a.lastSeenDate.getTime() : 0;
      const timeB = b.lastSeenDate ? b.lastSeenDate.getTime() : 0;
      comparison = timeA - timeB;
    } else if (sortBy === "rate") {
      const rateA = a.standard_rate || 0;
      const rateB = b.standard_rate || 0;
      comparison = rateA - rateB;
    } else if (sortBy === "age") {
      const ageA = typeof getClientAge(a.born) === "number" ? (getClientAge(a.born) as number) : 0;
      const ageB = typeof getClientAge(b.born) === "number" ? (getClientAge(b.born) as number) : 0;
      comparison = ageA - ageB;
    }

    return sortOrder === "asc" ? comparison : -comparison;
  });

  // Grouping logic
  const now = new Date();
  const oneMonthAgo = new Date();
  oneMonthAgo.setDate(now.getDate() - 30);
  const threeMonthsAgo = new Date();
  threeMonthsAgo.setDate(now.getDate() - 90);

  const sortByLastSeenDesc = (a: ClientWithAppointments, b: ClientWithAppointments) => {
    const timeA = a.lastSeenDate ? a.lastSeenDate.getTime() : 0;
    const timeB = b.lastSeenDate ? b.lastSeenDate.getTime() : 0;
    return timeB - timeA;
  };

  const groups = {
    lastMonth: sortedClients.filter(
      (c) => (c.lastSeenDate && c.lastSeenDate >= oneMonthAgo) || c.appointments.some(app => new Date(app.date) > now)
    ).sort(sortByLastSeenDesc),
    oneToThreeMonths: sortedClients.filter(
      (c) =>
        !c.appointments.some(app => new Date(app.date) > now) &&
        c.lastSeenDate &&
        c.lastSeenDate < oneMonthAgo &&
        c.lastSeenDate >= threeMonthsAgo
    ).sort(sortByLastSeenDesc),
    threePlusMonths: sortedClients.filter(
      (c) =>
        !c.appointments.some(app => new Date(app.date) > now) &&
        (!c.lastSeenDate || c.lastSeenDate < threeMonthsAgo)
    ).sort(sortByLastSeenDesc),
  };

  // Financial Calculations
  const activeClients = clients.filter((c) => {
    if (c.appointments.some(app => new Date(app.date) > now)) return true;
    if (!c.lastSeenDate) return false;
    const diffDays = (now.getTime() - c.lastSeenDate.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays <= 90;
  });

  const totalActiveClients = activeClients.length;
  
  const averageSessionRate = clients.length > 0
    ? clients.reduce((acc, c) => acc + (c.standard_rate ?? 50), 0) / clients.length
    : 0;

  // Projected Monthly Revenue
  const projectedMonthlyRevenue = clients.reduce((acc, c) => {
    const recentAppsCount = c.appointments.filter(app => {
      const appDate = new Date(app.date);
      const diffDays = (now.getTime() - appDate.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays <= 90;
    }).length;
    
    let frequency = recentAppsCount / 3;
    if (frequency === 0 && c.lastSeenDate && (now.getTime() - c.lastSeenDate.getTime()) / (1000 * 60 * 60 * 24) <= 30) {
      frequency = 1.0; // default fallback for recently active
    }
    
    return acc + ((c.standard_rate ?? 50) * frequency);
  }, 0);

  // Rate Distribution Data
  const rateDistribution = {
    free: clients.filter(c => (c.standard_rate ?? 50) === 0).length,
    r30: clients.filter(c => (c.standard_rate ?? 50) === 30).length,
    r50: clients.filter(c => (c.standard_rate ?? 50) === 50).length,
    r70: clients.filter(c => (c.standard_rate ?? 50) === 70).length,
    r80: clients.filter(c => (c.standard_rate ?? 50) === 80).length,
    r90: clients.filter(c => (c.standard_rate ?? 50) === 90).length,
    r100: clients.filter(c => (c.standard_rate ?? 50) === 100).length,
    r120: clients.filter(c => (c.standard_rate ?? 50) === 120).length,
    r150: clients.filter(c => (c.standard_rate ?? 50) === 150).length,
    custom: clients.filter(c => {
      const rate = c.standard_rate ?? 50;
      return ![0, 30, 50, 70, 80, 90, 100, 120, 150].includes(rate);
    }).length,
  };

  // Simulator Calculations
  const currentProjectedRevenue = totalActiveClients * averageSessionRate * simulatorFrequency;
  const targetProjectedRevenue = simulatorClients * targetRate * simulatorFrequency;
  const revenueIncrease = targetProjectedRevenue - currentProjectedRevenue;
  const percentageIncrease = currentProjectedRevenue > 0 ? (revenueIncrease / currentProjectedRevenue) * 100 : 0;

  // Weekly Booking Simulator Calculations
  const weeklySimulatorMetrics = useMemo(() => {
    let currentTotal = 0;
    let targetTotal = 0;
    const selectedClientsDetails = clients.filter(c => selectedWeeklyClients.includes(c.id)).map(c => {
      const currentRate = c.standard_rate ?? 50;
      const targetRate = c.target_rate ?? currentRate;
      currentTotal += currentRate;
      targetTotal += targetRate;
      return {
        id: c.id,
        name: c.name,
        currentRate,
        targetRate
      };
    });

    const increase = targetTotal - currentTotal;
    const annualizedImpact = increase * 52;

    return {
      count: selectedClientsDetails.length,
      details: selectedClientsDetails,
      currentTotal,
      targetTotal,
      increase,
      annualizedImpact
    };
  }, [clients, selectedWeeklyClients]);

  // Salary Simulator Calculations (Last Month Clients)
  const salaryMetrics = useMemo(() => {
    const lastMonthClients = clients.filter(
      (c) => (c.lastSeenDate && c.lastSeenDate >= oneMonthAgo) || c.appointments.some(app => new Date(app.date) > now)
    );

    let currentWeeklyTotal = 0;
    let simWeeklyTotal = 0;

    const clientDetails = lastMonthClients.map(client => {
      const rate = client.standard_rate ?? 50;
      
      // Calculate actual monthly frequency based on last 90 days
      const recentAppsCount = client.appointments.filter(app => {
        const appDate = new Date(app.date);
        const diffDays = (now.getTime() - appDate.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays <= 90;
      }).length;
      
      let currentMonthlyFreq = recentAppsCount / 3;
      if (currentMonthlyFreq === 0) {
        currentMonthlyFreq = 1.0; // default fallback
      }

      const currentWeeklyFreq = currentMonthlyFreq / 4.33;
      const currentWeeklyRev = rate * currentWeeklyFreq;
      currentWeeklyTotal += currentWeeklyRev;

      // Sandbox calculations
      const override = clientOverrides[client.id] || {};
      const isActive = override.active !== false; // default to active
      
      let simRate = rate;
      let simFreq = currentMonthlyFreq;

      if (isSandboxActive) {
        if (override.rate !== undefined) {
          simRate = override.rate;
        } else {
          simRate = globalSimRate;
        }

        if (override.frequency !== undefined) {
          simFreq = override.frequency;
        } else {
          simFreq = globalSimFrequency;
        }
      }

      const simWeeklyFreq = isActive ? (simFreq / 4.33) : 0;
      const simWeeklyRev = simRate * simWeeklyFreq;
      if (isActive) {
        simWeeklyTotal += simWeeklyRev;
      }

      return {
        id: client.id,
        name: client.name,
        currentRate: rate,
        currentFreq: currentMonthlyFreq,
        currentWeeklyRev,
        simRate,
        simFreq,
        simWeeklyRev,
        isActive
      };
    });

    return {
      clientsCount: lastMonthClients.length,
      clientDetails,
      current: {
        weekly: currentWeeklyTotal,
        fortnightly: currentWeeklyTotal * 2,
        monthly: currentWeeklyTotal * 4.33,
        annual: currentWeeklyTotal * 52,
        avgRate: lastMonthClients.length > 0 ? lastMonthClients.reduce((acc, c) => acc + (c.standard_rate ?? 50), 0) / lastMonthClients.length : 0
      },
      simulated: {
        weekly: simWeeklyTotal,
        fortnightly: simWeeklyTotal * 2,
        monthly: simWeeklyTotal * 4.33,
        annual: simWeeklyTotal * 52,
        avgRate: lastMonthClients.length > 0 ? clientDetails.reduce((acc, c) => acc + (c.isActive ? c.simRate : 0), 0) / clientDetails.filter(c => c.isActive).length : 0
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [clients, isSandboxActive, globalSimRate, globalSimFrequency, clientOverrides]);

  // Weekly & monthly revenue — uses price_amount when set, falls back to client standard_rate
  const { thisWeekRevenue, thisWeekSessions } = useMemo(() => {
    const now = new Date();
    const weekStart  = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd    = endOfWeek(now, { weekStartsOn: 1 });
    const monthStart = startOfMonth(now);
    let weekRev = 0, weekCount = 0, monthRev = 0, monthCount = 0;
    clients.forEach(c => {
      const rate = c.standard_rate ?? 50;
      c.appointments.forEach(app => {
        const d = new Date(app.date);
        const earned = Number(app.price_amount) > 0 ? Number(app.price_amount) : rate;
        if (d >= weekStart && d <= weekEnd)  { weekRev  += earned; weekCount++; }
        if (d >= monthStart && d <= now)      { monthRev += earned; monthCount++; }
      });
    });
    // Days remaining Mon(1)–Sun(7); if today is Sun, 0 days left
    const todayDow = now.getDay(); // 0=Sun,1=Mon…6=Sat
    const daysLeft = todayDow === 0 ? 0 : 7 - todayDow;
    return { thisWeekRevenue: weekRev, thisWeekSessions: weekCount, thisMonthRevenue: monthRev, thisMonthSessions: monthCount, daysLeftInWeek: daysLeft };
  }, [clients]);

  const handleClientOverrideChange = (clientId: string, field: 'rate' | 'frequency' | 'active', value: number | boolean) => {
    setClientOverrides(prev => {
      const current = prev[clientId] || {};
      return {
        ...prev,
        [clientId]: {
          ...current,
          [field]: value
        }
      };
    });
  };

  // QUICK SELECT HANDLERS FOR SIMULATOR
  const handleSelectAllActive = () => {
    const activeIds = groups.lastMonth.map(c => c.id);
    setSelectedWeeklyClients(activeIds);
    localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(activeIds));
    showSuccess("Selected all active clients (seen in last 30 days).");
  };

  const handleSelectAllNeedsFollowUp = () => {
    const needsFollowUpIds = clients.filter(c => c.followUpStatus === "Needs Follow-up").map(c => c.id);
    setSelectedWeeklyClients(needsFollowUpIds);
    localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(needsFollowUpIds));
    showSuccess("Selected all clients needing follow-up.");
  };

  const handleSelectAllOneToThreeMonths = () => {
    const ids = groups.oneToThreeMonths.map(c => c.id);
    setSelectedWeeklyClients(ids);
    localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(ids));
    showSuccess("Selected all clients seen 1-3 months ago.");
  };

  // SECTION SELECT ALL HANDLERS
  const isAllLastMonthSelected = groups.lastMonth.length > 0 && groups.lastMonth.every(c => selectedWeeklyClients.includes(c.id));
  const handleToggleAllLastMonth = () => {
    const lastMonthIds = groups.lastMonth.map(c => c.id);
    if (isAllLastMonthSelected) {
      setSelectedWeeklyClients(prev => {
        const updated = prev.filter(id => !lastMonthIds.includes(id));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    } else {
      setSelectedWeeklyClients(prev => {
        const updated = Array.from(new Set([...prev, ...lastMonthIds]));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    }
  };

  const isAllOneToThreeMonthsSelected = groups.oneToThreeMonths.length > 0 && groups.oneToThreeMonths.every(c => selectedWeeklyClients.includes(c.id));
  const handleToggleAllOneToThreeMonths = () => {
    const ids = groups.oneToThreeMonths.map(c => c.id);
    if (isAllOneToThreeMonthsSelected) {
      setSelectedWeeklyClients(prev => {
        const updated = prev.filter(id => !ids.includes(id));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    } else {
      setSelectedWeeklyClients(prev => {
        const updated = Array.from(new Set([...prev, ...ids]));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    }
  };

  const isAllThreePlusMonthsSelected = groups.threePlusMonths.length > 0 && groups.threePlusMonths.every(c => selectedWeeklyClients.includes(c.id));
  const handleToggleAllThreePlusMonths = () => {
    const ids = groups.threePlusMonths.map(c => c.id);
    if (isAllThreePlusMonthsSelected) {
      setSelectedWeeklyClients(prev => {
        const updated = prev.filter(id => !ids.includes(id));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    } else {
      setSelectedWeeklyClients(prev => {
        const updated = Array.from(new Set([...prev, ...ids]));
        localStorage.setItem("rk_selected_weekly_clients", JSON.stringify(updated));
        return updated;
      });
    }
  };

  // SANDBOX PRESETS
  const handleApplyPreset = (preset: 'conservative' | 'moderate' | 'target' | 'reset') => {
    if (preset === 'reset') {
      setIsSandboxActive(false);
      setGlobalSimRate(150);
      setGlobalSimFrequency(1.5);
      setClientOverrides({});
      showSuccess("Preview reset to actual values.");
      return;
    }

    setIsSandboxActive(true);
    if (preset === 'conservative') {
      setGlobalSimRate(Math.round(averageSessionRate * 1.1));
      setGlobalSimFrequency(1.5);
      const overrides: Record<string, { rate?: number; frequency?: number; active?: boolean }> = {};
      clients.forEach(c => {
        overrides[c.id] = {
          rate: Math.round((c.standard_rate ?? 50) * 1.1),
          frequency: 1.5,
          active: true
        };
      });
      setClientOverrides(overrides);
      showSuccess("Applied Conservative Preset (+10% rate increase).");
    } else if (preset === 'moderate') {
      setGlobalSimRate(Math.round(averageSessionRate * 1.25));
      setGlobalSimFrequency(1.5);
      const overrides: Record<string, { rate?: number; frequency?: number; active?: boolean }> = {};
      clients.forEach(c => {
        overrides[c.id] = {
          rate: Math.round((c.standard_rate ?? 50) * 1.25),
          frequency: 1.5,
          active: true
        };
      });
      setClientOverrides(overrides);
      showSuccess("Applied Moderate Preset (+25% rate increase).");
    } else if (preset === 'target') {
      setGlobalSimRate(150);
      setGlobalSimFrequency(1.5);
      const overrides: Record<string, { rate?: number; frequency?: number; active?: boolean }> = {};
      clients.forEach(c => {
        overrides[c.id] = {
          rate: 150,
          frequency: 1.5,
          active: true
        };
      });
      setClientOverrides(overrides);
      showSuccess("Applied Target Preset ($150 standard rate).");
    }
  };

  // RESET FILTERS
  const isFilterActive = filterRate !== "all" || filterFollowUp !== "all" || searchQuery !== "";
  const handleResetFilters = () => {
    setFilterRate("all");
    setFilterFollowUp("all");
    setSearchQuery("");
    showSuccess("Filters reset.");
  };

  const activeRoadmap = aiSuggestions?.roadmap || STATIC_ROADMAP;
  const activeStrategies = aiSuggestions?.strategies || STATIC_STRATEGIES;

  const renderMobileClient = (client: ClientWithAppointments) => (
    <ClientRowMobileCard
      key={client.id}
      client={client}
      calculateAge={getClientAge}
      handleRateChange={handleRateChange}
      handleOpenOverrideModal={handleOpenOverrideModal}
      selectedWeeklyClients={selectedWeeklyClients}
      onToggleWeeklyClient={handleToggleWeeklyClient}
      onSetTargetRate={handleSetTargetRate}
      onSetRateUpdatedDate={handleSetRateUpdatedDate}
      onSetClosed={handleSetClosed}
      isLapsedSection={false}
      onQuickBook={(id) => { setBookingClientId(id); setIsBookingModalOpen(true); }}
      onRefresh={fetchData}
      averageSessionRate={averageSessionRate}
      compact={compactRows}
    />
  );

  return (
      <>
      {/* Page padding comes from the host: AppLayout on the standalone page,
          BusinessPage on /audit. Keep this root padding-free. */}
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* No "Back" button — this is a tab within the Business Hub, reached
            via the sidebar nav, not a standalone route. */}
        <PageHeader
          title={title}
          subtitle={subtitle}
          icon={FileText}
        />

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-muted-foreground">Loading client rates…</p>
          </div>
        ) : (
          <div className="space-y-8">
          {/* ── Persistent summary strip ── */}
          {showSummary && <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card shadow-xs sm:grid-cols-4">
            {[
              { label: "Active clients", value: totalActiveClients.toString(), sub: "seen last 90 days", colour: "text-foreground", icon: Users },
              { label: "Avg session rate", value: `$${averageSessionRate.toFixed(0)}`, sub: "target $150", colour: "text-foreground", icon: DollarSign },
              { label: "This week", value: `$${thisWeekRevenue.toLocaleString()}`, sub: `${thisWeekSessions} sessions`, colour: "text-foreground", icon: Calendar },
              { label: "Projected monthly", value: `$${Math.round(projectedMonthlyRevenue).toLocaleString()}`, sub: "FNH only · current rates", colour: "text-foreground", icon: TrendingUp },
            ].map(({ label, value, sub, colour, icon: Icon }, i) => (
              <div key={label} className={cn("flex flex-col gap-2 p-4 sm:p-5", i % 2 === 1 && "border-l border-border", i >= 2 && "border-t border-border sm:border-t-0", i === 2 && "sm:border-l")}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] leading-tight text-muted-foreground">{label}</p>
                  <Icon size={15} className="shrink-0 text-muted-foreground/40" />
                </div>
                <p className={cn("text-2xl font-semibold leading-none tracking-[-0.02em] tabular-nums", colour)}>{value}</p>
                <p className="text-xs text-muted-foreground">{sub}</p>
                {label === "Avg session rate" && (
                  <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${Math.min(100, (averageSessionRate / 150) * 100)}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>}

          <Tabs value={auditTab} onValueChange={setAuditTab} className="space-y-8">
            {/* Plain underline tabs, not the filled-pill grid — same "tacky"
                pattern already fixed on the Business Hub's own tab row. */}
            {visibleTabs.length > 1 && <div className="w-full max-w-3xl border-b border-border">
              <div className="flex gap-6 overflow-x-auto no-scrollbar" role="tablist" aria-label="Rates and audit tools">
                {visibleTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={auditTab === t.id}
                    onClick={() => setAuditTab(t.id)}
                    className={cn(
                      "-mb-px shrink-0 border-b-2 py-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
                      auditTab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>}

            {/* TAB 1: RATES & RECENCY */}
            <TabsContent value="rates" className="space-y-6">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Current rate is each client&apos;s standing rate today. Historical session amounts can be lower, higher, or free — those remain the amounts charged for those sessions and appear separately in Money → Income.
              </p>
              {/* Weekly booking simulator */}
              <section className="space-y-5">
                <div className="flex flex-col gap-3 border-b border-border pb-2 md:flex-row md:items-end md:justify-between">
                  <div className="space-y-0.5">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <CalendarCheck size={15} className="text-primary" /> Weekly booking simulator
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Select clients from the lists below to simulate this week's bookings and see the impact of your rate ladder.
                    </p>
                  </div>
                  {weeklySimulatorMetrics.count > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClearWeeklyClients}
                      className="h-8 shrink-0 gap-1.5 self-start rounded-lg px-2 text-xs text-muted-foreground md:self-auto"
                    >
                      <Trash2 size={14} /> Clear simulator
                    </Button>
                  )}
                </div>

                {/* Quick select */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Quick select</span>
                  <Button variant="outline" size="sm" onClick={handleSelectAllActive} className="h-8 rounded-lg text-xs">Active (last 30 days)</Button>
                  <Button variant="outline" size="sm" onClick={handleSelectAllOneToThreeMonths} className="h-8 rounded-lg text-xs">1–3 months ago</Button>
                  <Button variant="outline" size="sm" onClick={handleSelectAllNeedsFollowUp} className="h-8 rounded-lg text-xs">Needs follow-up</Button>
                </div>

                {weeklySimulatorMetrics.count === 0 ? (
                  <div className="space-y-1 rounded-xl bg-muted/50 px-6 py-5 text-center">
                    <p className="text-[13px] font-medium text-foreground">No clients selected for this week.</p>
                    <p className="text-xs text-muted-foreground">
                      Check the box next to any client's name in the lists below to add them to this week's schedule.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                    <div className="space-y-2 lg:col-span-6">
                      <span className="block text-[11px] font-medium text-muted-foreground">
                        This week's schedule ({weeklySimulatorMetrics.count})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {weeklySimulatorMetrics.details.map(c => (
                          <span
                            key={c.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 py-1 pl-3 pr-1.5 text-xs font-medium text-foreground"
                          >
                            {c.name}
                            <span className="font-semibold tabular-nums text-primary-strong">${c.currentRate}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleWeeklyClient(c.id)}
                              aria-label={`Remove ${c.name} from this week`}
                              className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
                            >
                              <X size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 rounded-xl bg-muted/50 p-4 sm:grid-cols-3 lg:col-span-6">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">Current earnings</span>
                        <p className="text-2xl font-semibold tabular-nums text-foreground">${weeklySimulatorMetrics.currentTotal}</p>
                        <span className="block text-[11px] text-muted-foreground">at current rates</span>
                      </div>
                      <div className="space-y-1 border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                        <span className="block text-[11px] font-medium text-primary-strong">Target earnings</span>
                        <p className="text-2xl font-semibold tabular-nums text-primary-strong">${weeklySimulatorMetrics.targetTotal}</p>
                        <span className="block text-[11px] text-muted-foreground">at target rates</span>
                      </div>
                      <div className="space-y-1 border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                        <span className="block text-[11px] font-medium text-primary-strong">Weekly increase</span>
                        <p className="text-2xl font-semibold tabular-nums text-primary-strong">+${weeklySimulatorMetrics.increase}</p>
                        <span className="block text-[11px] text-muted-foreground">+${weeklySimulatorMetrics.annualizedImpact.toLocaleString()}/yr</span>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Search, filters and sorting — sticky under the top bar */}
              <div className="sticky top-0 z-20 -mx-4 border-y border-border bg-background/90 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/75 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:max-w-xs">
                    <div className="relative w-full">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                      <Input
                        placeholder="Search clients"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="h-9 rounded-lg border-border bg-card pl-9"
                      />
                    </div>
                    {isFilterActive && (
                      <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <span className="whitespace-nowrap">Showing {filteredClients.length} of {clients.length}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleResetFilters}
                          className="h-8 rounded-lg px-2 text-xs font-medium text-primary-strong"
                        >
                          Reset
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Filter size={14} className="text-muted-foreground" />
                      <Select value={filterRate} onValueChange={setFilterRate}>
                        <SelectTrigger className="h-9 w-[136px] rounded-lg border-border bg-card text-[13px]">
                          <SelectValue placeholder="Rate tier" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl shadow-sm">
                          <SelectItem value="all">All rates</SelectItem>
                          <SelectItem value="free">Free</SelectItem>
                          <SelectItem value="30">$30</SelectItem>
                          <SelectItem value="50">$50</SelectItem>
                          <SelectItem value="70">$70</SelectItem>
                          <SelectItem value="80">$80</SelectItem>
                          <SelectItem value="90">$90</SelectItem>
                          <SelectItem value="100">$100</SelectItem>
                          <SelectItem value="120">$120</SelectItem>
                          <SelectItem value="150">$150</SelectItem>
                          <SelectItem value="custom">Custom</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Select value={filterFollowUp} onValueChange={setFilterFollowUp}>
                      <SelectTrigger className="h-9 w-[150px] rounded-lg border-border bg-card text-[13px]">
                        <SelectValue placeholder="Follow-up" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-sm">
                        <SelectItem value="all">All statuses</SelectItem>
                        <SelectItem value="Booked">Booked</SelectItem>
                        <SelectItem value="Needs Follow-up">Needs follow-up</SelectItem>
                        <SelectItem value="No Future Bookings">No future bookings</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={sortBy} onValueChange={(value: string) => setSortBy(value as "name" | "lastSeen" | "rate" | "age")}>
                      <SelectTrigger className="h-9 w-[130px] rounded-lg border-border bg-card text-[13px]">
                        <SelectValue placeholder="Sort by" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl shadow-sm">
                        <SelectItem value="name">Name</SelectItem>
                        <SelectItem value="lastSeen">Last seen</SelectItem>
                        <SelectItem value="rate">Current rate</SelectItem>
                        <SelectItem value="age">Age</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
                      aria-label={sortOrder === "asc" ? "Sort descending" : "Sort ascending"}
                      title={sortOrder === "asc" ? "Sort descending" : "Sort ascending"}
                      className="h-9 w-9 rounded-lg border-border bg-card"
                    >
                      <ArrowUpDown size={15} />
                    </Button>

                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCompactRows(prev => !prev)}
                      aria-label={compactRows ? "Use normal row height" : "Use compact row height"}
                      aria-pressed={compactRows}
                      className={cn(
                        "h-9 w-9 rounded-lg border-border bg-card",
                        compactRows && "border-primary/30 bg-primary/10 text-primary-strong"
                      )}
                      title={compactRows ? "Compact view" : "Normal view"}
                    >
                      <Columns size={15} />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Grouped Collapsible Sections */}
              <div className="space-y-4">
                {/* Section 1: Last Month */}
                <Card className="border border-border shadow-sm rounded-xl overflow-hidden bg-card">
                  <div className="flex w-full flex-col justify-between gap-3 bg-muted/20 p-4 text-left sm:flex-row sm:items-center sm:px-5">
                    <button
                      onClick={() => toggleSection("lastMonth")}
                      aria-expanded={!collapsedSections.lastMonth}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-muted text-primary-strong flex items-center justify-center">
                        <CheckCircle2 size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">Active & upcoming</h3>
                        <p className="text-xs text-muted-foreground">Seen in the last 30 days, or booked in the future</p>
                      </div>
                      <Badge variant="secondary" className="ml-2 bg-primary/10 text-primary-strong border-none font-medium">
                        {groups.lastMonth.length} {groups.lastMonth.length === 1 ? "client" : "clients"}
                      </Badge>
                    </button>
                    
                    <div className="flex items-center gap-3 self-end sm:self-center">
                      {groups.lastMonth.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleToggleAllLastMonth}
                          className="h-8 rounded-lg text-xs font-medium"
                        >
                          {isAllLastMonthSelected ? "Deselect all" : "Select all for sim"}
                        </Button>
                      )}
                      <button type="button" onClick={() => toggleSection("lastMonth")} aria-label={`${collapsedSections.lastMonth ? "Expand" : "Collapse"} ${"active and upcoming clients"}`} className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                        {collapsedSections.lastMonth ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      </button>
                    </div>
                  </div>

                  {!collapsedSections.lastMonth && (
                    <CardContent className="p-0 border-t border-border/40">
                      {groups.lastMonth.length === 0 ? (
                        <div className="p-8 text-center text-[13px] font-medium text-muted-foreground">
                          No active clients right now.
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3 p-3 md:hidden">
                            {groups.lastMonth.map(renderMobileClient)}
                          </div>
                          <div className="hidden overflow-x-auto md:block">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-border/40 bg-muted/10 text-xs font-medium text-muted-foreground">
                                <th className="w-12 py-2.5 pl-4 pr-3 text-[11px] font-medium">Sim</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Client</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Last seen / next booked</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Current rate → target rate</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Preferred time</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Follow-up status</th>
                                <th className="py-2.5 pl-3 pr-4 text-right text-[11px] font-medium">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                              {groups.lastMonth.map((client) => (
                                <ClientRow
                                  key={client.id}
                                  client={client}
                                  calculateAge={getClientAge}
                                  handleRateChange={handleRateChange}
                                  handleOpenOverrideModal={handleOpenOverrideModal}
                                  selectedWeeklyClients={selectedWeeklyClients}
                                  onToggleWeeklyClient={handleToggleWeeklyClient}
                                  onSetTargetRate={handleSetTargetRate}
                                  onSetRateUpdatedDate={handleSetRateUpdatedDate}
                                  onSetClosed={handleSetClosed}
                                  isLapsedSection={false}
                                  onQuickBook={(id) => { setBookingClientId(id); setIsBookingModalOpen(true); }}
                                  onRefresh={fetchData}
                                  averageSessionRate={averageSessionRate}
                                  compact={compactRows}
                                />
                              ))}
                            </tbody>
                          </table>
                          </div>
                        </>
                      )}
                    </CardContent>
                  )}
                </Card>

                {/* Section 2: 1-3 Months */}
                <Card className="border border-border shadow-sm rounded-xl overflow-hidden bg-card">
                  <div className="flex w-full flex-col justify-between gap-3 bg-muted/20 p-4 text-left sm:flex-row sm:items-center sm:px-5">
                    <button
                      onClick={() => toggleSection("oneToThreeMonths")}
                      aria-expanded={!collapsedSections.oneToThreeMonths}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                        <Clock size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">1–3 months</h3>
                        <p className="text-xs text-muted-foreground">Seen 30 to 90 days ago</p>
                      </div>
                      <Badge variant="secondary" className="ml-2 bg-muted text-muted-foreground border-none font-medium">
                        {groups.oneToThreeMonths.length} {groups.oneToThreeMonths.length === 1 ? "client" : "clients"}
                      </Badge>
                    </button>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      {groups.oneToThreeMonths.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleToggleAllOneToThreeMonths}
                          className="h-8 rounded-lg text-xs font-medium"
                        >
                          {isAllOneToThreeMonthsSelected ? "Deselect all" : "Select all for sim"}
                        </Button>
                      )}
                      <button type="button" onClick={() => toggleSection("oneToThreeMonths")} aria-label={`${collapsedSections.oneToThreeMonths ? "Expand" : "Collapse"} ${"1 to 3 months clients"}`} className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                        {collapsedSections.oneToThreeMonths ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      </button>
                    </div>
                  </div>

                  {!collapsedSections.oneToThreeMonths && (
                    <CardContent className="p-0 border-t border-border/40">
                      {groups.oneToThreeMonths.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                          <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
                            <Inbox size={20} className="text-muted-foreground/40" />
                          </div>
                          <p className="text-[13px] font-medium text-muted-foreground">No clients in this range right now.</p>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3 p-3 md:hidden">
                            {groups.oneToThreeMonths.map(renderMobileClient)}
                          </div>
                          <div className="hidden overflow-x-auto md:block">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-border/40 bg-muted/10 text-xs font-medium text-muted-foreground">
                                <th className="w-12 py-2.5 pl-4 pr-3 text-[11px] font-medium">Sim</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Client</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Last seen / next booked</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Current rate → target rate</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Preferred time</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Follow-up status</th>
                                <th className="py-2.5 pl-3 pr-4 text-right text-[11px] font-medium">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                              {groups.oneToThreeMonths.map((client) => (
                                <ClientRow
                                  key={client.id}
                                  client={client}
                                  calculateAge={getClientAge}
                                  handleRateChange={handleRateChange}
                                  handleOpenOverrideModal={handleOpenOverrideModal}
                                  selectedWeeklyClients={selectedWeeklyClients}
                                  onToggleWeeklyClient={handleToggleWeeklyClient}
                                  onSetTargetRate={handleSetTargetRate}
                                  onSetRateUpdatedDate={handleSetRateUpdatedDate}
                                  onSetClosed={handleSetClosed}
                                  isLapsedSection={false}
                                  onQuickBook={(id) => { setBookingClientId(id); setIsBookingModalOpen(true); }}
                                  onRefresh={fetchData}
                                  averageSessionRate={averageSessionRate}
                                  compact={compactRows}
                                />
                              ))}
                            </tbody>
                          </table>
                          </div>
                        </>
                      )}
                    </CardContent>
                  )}
                </Card>

                {/* Section 3: 3+ Months (Lapsed Clients with Re-engagement priority) */}
                <Card className="border border-border shadow-sm rounded-xl overflow-hidden bg-card">
                  <div className="flex w-full flex-col justify-between gap-3 bg-muted/20 p-4 text-left sm:flex-row sm:items-center sm:px-5">
                    <button
                      onClick={() => toggleSection("threePlusMonths")}
                      aria-expanded={!collapsedSections.threePlusMonths}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/10 text-warning-strong">
                        <AlertCircle size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">3+ months</h3>
                        <p className="text-xs text-muted-foreground">Seen more than 90 days ago, or never seen</p>
                      </div>
                      <Badge variant="secondary" className="ml-2 border-none bg-warning/10 font-medium text-warning-strong">
                        {groups.threePlusMonths.length} {groups.threePlusMonths.length === 1 ? "client" : "clients"}
                      </Badge>
                    </button>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      {groups.threePlusMonths.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleToggleAllThreePlusMonths}
                          className="h-8 rounded-lg text-xs font-medium"
                        >
                          {isAllThreePlusMonthsSelected ? "Deselect all" : "Select all for sim"}
                        </Button>
                      )}
                      <button type="button" onClick={() => toggleSection("threePlusMonths")} aria-label={`${collapsedSections.threePlusMonths ? "Expand" : "Collapse"} ${"3 plus months clients"}`} className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                        {collapsedSections.threePlusMonths ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      </button>
                    </div>
                  </div>

                  {!collapsedSections.threePlusMonths && (
                    <CardContent className="p-0 border-t border-border/40">
                      {groups.threePlusMonths.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                          <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
                            <CheckCircle2 size={20} className="text-muted-foreground/40" />
                          </div>
                          <p className="text-[13px] font-medium text-muted-foreground">Every client has visited in the last 90 days.</p>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3 p-3 md:hidden">
                            {groups.threePlusMonths.map(renderMobileClient)}
                          </div>
                          <div className="hidden overflow-x-auto md:block">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="border-b border-border/40 bg-muted/10 text-xs font-medium text-muted-foreground">
                                <th className="w-12 py-2.5 pl-4 pr-3 text-[11px] font-medium">Sim</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Client</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Last seen</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Current rate → target rate</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Re-engagement priority</th>
                                <th className="px-3 py-2.5 text-[11px] font-medium">Follow-up status</th>
                                <th className="py-2.5 pl-3 pr-4 text-right text-[11px] font-medium">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                              {groups.threePlusMonths.map((client) => (
                                <ClientRow
                                  key={client.id}
                                  client={client}
                                  calculateAge={getClientAge}
                                  handleRateChange={handleRateChange}
                                  handleOpenOverrideModal={handleOpenOverrideModal}
                                  selectedWeeklyClients={selectedWeeklyClients}
                                  onToggleWeeklyClient={handleToggleWeeklyClient}
                                  onSetTargetRate={handleSetTargetRate}
                                  onSetRateUpdatedDate={handleSetRateUpdatedDate}
                                  onSetClosed={handleSetClosed}
                                  isLapsedSection={true}
                                  onQuickBook={(id) => { setBookingClientId(id); setIsBookingModalOpen(true); }}
                                  onRefresh={fetchData}
                                  averageSessionRate={averageSessionRate}
                                  compact={compactRows}
                                />
                              ))}
                            </tbody>
                          </table>
                          </div>
                        </>
                      )}
                    </CardContent>
                  )}
                </Card>
              </div>
            </TabsContent>

            {/* TAB 2: TIMETABLE VISUALIZER */}
            <TabsContent value="timetable" className="space-y-8">
              <TimetableVisualizer clients={clients} />
            </TabsContent>

            {/* TAB 3: SALARY SIMULATOR */}
            <TabsContent value="salary" className="space-y-8">

              {/* How-to guide */}
              <section className="flex items-start gap-3 rounded-xl bg-muted/50 p-4">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
                  <Info size={15} />
                </div>
                <div className="min-w-0 space-y-3">
                  <h2 className="text-sm font-semibold text-foreground">How to use the salary simulator</h2>
                  <ol className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary-strong">1</span>
                      <span><strong className="font-medium text-foreground">Check your current baseline</strong> — the left column shows what you're earning now, based on clients seen in the last 30 days and their actual session frequencies.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary-strong">2</span>
                      <span><strong className="font-medium text-foreground">Toggle Preview mode on</strong> — use the global sliders or client-by-client controls on the right to test a new rate or frequency scenario. The right column instantly reflects the impact.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary-strong">3</span>
                      <span><strong className="font-medium text-foreground">Try a preset</strong> — Conservative (+10%), Moderate (+25%), or Target ($150) are quick-start scenarios. Hit Reset preview any time to return to your actual numbers.</span>
                    </li>
                  </ol>
                </div>
              </section>

              {/* Progress to $150/session & active client base */}
              <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card shadow-xs sm:grid-cols-2">
                <div className="space-y-3 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] text-muted-foreground">Progress to $150/session</span>
                    <Target size={15} className="text-muted-foreground/40" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl font-semibold tabular-nums text-foreground">
                      ${isSandboxActive ? salaryMetrics.simulated.avgRate.toFixed(0) : salaryMetrics.current.avgRate.toFixed(0)}
                    </h3>
                    <span className="text-[13px] text-muted-foreground">/ $150 target</span>
                  </div>
                  <Progress
                    value={((isSandboxActive ? salaryMetrics.simulated.avgRate : salaryMetrics.current.avgRate) / 150) * 100}
                    className="h-1.5 bg-muted [&>div]:bg-primary"
                  />
                  <p className="text-xs text-muted-foreground">
                    {isSandboxActive ? "Preview" : "Current"} average rate of clients seen in the last 30 days.
                  </p>
                </div>

                <div className="space-y-3 border-t border-border p-4 sm:border-l sm:border-t-0 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] text-muted-foreground">Active client base</span>
                    <Users size={15} className="text-muted-foreground/40" />
                  </div>
                  <h3 className="text-2xl font-semibold tabular-nums text-foreground">{salaryMetrics.clientsCount}</h3>
                  <p className="text-xs text-muted-foreground">
                    Clients seen in the last 30 days — your active recurring practice.
                  </p>
                </div>
              </div>

              {/* Preview presets */}
              <section className="space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <Sliders size={15} className="text-primary" />
                  <h2 className="text-sm font-semibold text-foreground">Preview presets</h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  Quickly apply pre-configured pricing scenarios to see their immediate impact on your practice financials.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleApplyPreset('conservative')} className="h-8 rounded-lg text-xs">
                    Conservative (+10%)
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleApplyPreset('moderate')} className="h-8 rounded-lg text-xs">
                    Moderate (+25%)
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleApplyPreset('target')} className="h-8 rounded-lg text-xs">
                    Target ($150)
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleApplyPreset('reset')} className="h-8 rounded-lg text-xs text-destructive hover:bg-destructive/10 hover:text-destructive">
                    <RotateCcw size={14} /> Reset preview
                  </Button>
                </div>
              </section>

              {/* Main grid: projections vs client preview */}
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Left column: projections */}
                <section className="space-y-5 lg:col-span-7">
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <TrendingUp size={15} className="text-primary" /> Salary projections
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">Based on active clients seen in the last 30 days.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        id="sandbox-mode-toggle"
                        checked={isSandboxActive}
                        onCheckedChange={setIsSandboxActive}
                        className="data-[state=checked]:bg-primary"
                      />
                      <Label htmlFor="sandbox-mode-toggle" className="cursor-pointer text-xs font-medium text-muted-foreground">
                        Preview mode
                      </Label>
                    </div>
                  </div>

                  {/* Projections */}
                  <div>
                    <div className="grid grid-cols-3 border-b border-border pb-2 text-[11px] font-medium text-muted-foreground">
                      <div>Frequency</div>
                      <div className="tabular-nums">Current</div>
                      <div className="tabular-nums text-primary-strong">Preview</div>
                    </div>
                    <div className="divide-y divide-border/60">
                      {[
                        { label: "Weekly", current: salaryMetrics.current.weekly, sim: salaryMetrics.simulated.weekly },
                        { label: "Fortnightly", current: salaryMetrics.current.fortnightly, sim: salaryMetrics.simulated.fortnightly },
                        { label: "Monthly", current: salaryMetrics.current.monthly, sim: salaryMetrics.simulated.monthly },
                        { label: "Annual (salary)", current: salaryMetrics.current.annual, sim: salaryMetrics.simulated.annual, highlight: true },
                      ].map((row) => (
                        <div key={row.label} className={cn(
                          "grid grid-cols-3 items-center py-2.5 text-[13px]",
                          row.highlight && "font-medium"
                        )}>
                          <div className="font-medium text-foreground">{row.label}</div>
                          <div className="tabular-nums text-muted-foreground">${Math.round(row.current).toLocaleString()}</div>
                          <div className={cn("font-semibold tabular-nums", isSandboxActive ? "text-primary-strong" : "text-muted-foreground/40")}>
                            ${Math.round(row.sim).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Global preview controls */}
                  {isSandboxActive && (
                    <div className="space-y-5 rounded-xl bg-muted/50 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
                      <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <Sparkles size={14} className="text-primary-strong" /> Global preview controls
                      </h3>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <label className="text-xs font-medium text-muted-foreground">Global simulated rate</label>
                          <span className="text-[13px] font-semibold tabular-nums text-primary-strong">${globalSimRate}/session</span>
                        </div>
                        <Slider
                          value={[globalSimRate]}
                          onValueChange={(val) => setGlobalSimRate(val[0])}
                          min={30}
                          max={200}
                          step={5}
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <label className="text-xs font-medium text-muted-foreground">Global simulated frequency</label>
                          <span className="text-[13px] font-semibold tabular-nums text-primary-strong">{globalSimFrequency} sessions/mo</span>
                        </div>
                        <Slider
                          value={[globalSimFrequency]}
                          onValueChange={(val) => setGlobalSimFrequency(val[0])}
                          min={0.5}
                          max={4.0}
                          step={0.1}
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* Right column: client-by-client preview */}
                <section className="space-y-3 lg:col-span-5">
                  <div className="border-b border-border pb-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Users size={15} className="text-primary" /> Client preview
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">Customise individual client rates and frequencies.</p>
                  </div>
                  <div className="divide-y divide-border/60">
                    {salaryMetrics.clientDetails.map((client) => {
                      const override = clientOverrides[client.id] || {};
                      const isActive = override.active !== false;
                      const rate = override.rate !== undefined ? override.rate : (isSandboxActive ? globalSimRate : client.currentRate);
                      const freq = override.frequency !== undefined ? override.frequency : (isSandboxActive ? globalSimFrequency : client.currentFreq);

                      return (
                        <div key={client.id} className={cn("space-y-3 py-3 transition-opacity", !isActive && "opacity-50")}>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <Switch
                                checked={isActive}
                                onCheckedChange={(checked) => handleClientOverrideChange(client.id, 'active', checked)}
                                className="scale-75 data-[state=checked]:bg-primary"
                              />
                              <Link
                                to={`/clients/${client.id}`}
                                className="break-words text-[13px] font-medium text-foreground transition-colors hover:text-primary-strong hover:underline"
                              >
                                {client.name}
                              </Link>
                            </div>
                            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                              ${Math.round(client.currentWeeklyRev * 52).toLocaleString()}/yr
                            </span>
                          </div>

                          {isActive && isSandboxActive && (
                            <div className="space-y-3 border-t border-border/60 pt-3 animate-in fade-in duration-300">
                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                                  <span>Simulated rate</span>
                                  <span className="font-semibold tabular-nums text-primary-strong">${rate}</span>
                                </div>
                                <Slider
                                  value={[rate]}
                                  onValueChange={(val) => handleClientOverrideChange(client.id, 'rate', val[0])}
                                  min={0}
                                  max={200}
                                  step={5}
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                                  <span>Sessions/mo</span>
                                  <span className="font-semibold tabular-nums text-primary-strong">{freq.toFixed(1)}</span>
                                </div>
                                <Slider
                                  value={[freq]}
                                  onValueChange={(val) => handleClientOverrideChange(client.id, 'frequency', val[0])}
                                  min={0.5}
                                  max={4.0}
                                  step={0.1}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </TabsContent>

            {/* TAB 4: AI SUGGESTIONS */}
            <TabsContent value="suggestions" className="space-y-8">
              {/* Goal */}
              <section className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                  <div className="max-w-2xl space-y-2">
                    <p className="text-[11px] font-medium text-muted-foreground">Rate increase roadmap</p>
                    <h2 className="font-serif text-[26px] font-medium leading-tight tracking-[-0.02em] text-foreground">
                      $150/session by end of 2027
                    </h2>
                    <p className="text-[13px] leading-relaxed text-muted-foreground">
                      {aiSuggestions?.summary || "A four-phase plan to move every client to $150. Each phase targets a specific rate tier — use the Rates tab to action contact emails and confirm upgrades as you go."}
                    </p>
                    {lastAnalyzed && (
                      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Clock size={12} />
                        AI analysis updated {formatDistanceToNow(new Date(lastAnalyzed), { addSuffix: true })}
                      </p>
                    )}
                  </div>
                  <Button
                    onClick={handleGenerateSuggestions}
                    disabled={isAnalyzing}
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 gap-1.5 self-start rounded-lg text-[13px]"
                  >
                    {isAnalyzing ? (
                      <><Loader2 className="h-4 w-4 animate-spin" />Analysing…</>
                    ) : (
                      <><Wand2 size={14} />Refresh AI analysis</>
                    )}
                  </Button>
                </div>
              </section>

              {/* Action plan tasks */}
              <RoadmapTasks rateDistribution={rateDistribution} averageSessionRate={averageSessionRate} />

              {/* Transition roadmap & value-add strategies */}
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <section>
                  <div className="mb-3 border-b border-border pb-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <TrendingUp size={15} className="text-primary" /> Transition roadmap
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Step-by-step timeline to transition existing clients to higher rate tiers.
                    </p>
                  </div>
                  <div className="relative ml-1.5 space-y-6 border-l-2 border-border pl-5">
                    {activeRoadmap.map((step, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-[3px] border-background bg-primary" />
                        <div className="space-y-1">
                          <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary-strong">
                            {step.phase}
                          </span>
                          <h3 className="text-[13px] font-semibold text-foreground">{step.title}</h3>
                          <p className="text-[13px] leading-relaxed text-muted-foreground">{step.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <div className="mb-1 border-b border-border pb-2">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Sparkles size={15} className="text-muted-foreground" /> Value-add strategies
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Advice on how to justify higher rates and elevate the client experience.
                    </p>
                  </div>
                  <ul className="divide-y divide-border/60">
                    {activeStrategies.map((strategy, idx) => (
                      <li key={idx} className="space-y-1 py-3">
                        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          {strategy.title}
                        </h3>
                        <p className="pl-3.5 text-[13px] leading-relaxed text-muted-foreground">{strategy.description}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Revenue projection simulator */}
              <section className="space-y-5">
                <div className="border-b border-border pb-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <TrendingUp size={15} className="text-primary" /> Revenue projection simulator
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Adjust the sliders to see how your monthly revenue changes as you increase your average session rate toward $150.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                  {/* Sliders */}
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs font-medium text-muted-foreground">Target average session rate</label>
                        <span className="text-[13px] font-semibold tabular-nums text-primary-strong">${targetRate}</span>
                      </div>
                      <Slider
                        value={[targetRate]}
                        onValueChange={(val) => setTargetRate(val[0])}
                        min={30}
                        max={150}
                        step={5}
                        className="py-3"
                      />
                      <div className="flex justify-between text-[11px] font-medium tabular-nums text-muted-foreground">
                        <span>$30</span>
                        <span>$90</span>
                        <span>$150</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs font-medium text-muted-foreground">Active client count</label>
                        <span className="text-[13px] font-semibold tabular-nums text-primary-strong">{simulatorClients} clients</span>
                      </div>
                      <Slider
                        value={[simulatorClients]}
                        onValueChange={(val) => setSimulatorClients(val[0])}
                        min={5}
                        max={100}
                        step={1}
                        className="py-3"
                      />
                      <div className="flex justify-between text-[11px] font-medium tabular-nums text-muted-foreground">
                        <span>5 clients</span>
                        <span>50 clients</span>
                        <span>100 clients</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-xs font-medium text-muted-foreground">Avg sessions per client / month</label>
                        <span className="text-[13px] font-semibold tabular-nums text-primary-strong">{simulatorFrequency} sessions</span>
                      </div>
                      <Slider
                        value={[simulatorFrequency]}
                        onValueChange={(val) => setSimulatorFrequency(val[0])}
                        min={0.5}
                        max={4.0}
                        step={0.1}
                        className="py-3"
                      />
                      <div className="flex justify-between text-[11px] font-medium tabular-nums text-muted-foreground">
                        <span>0.5 sessions</span>
                        <span>2.0 sessions</span>
                        <span>4.0 sessions</span>
                      </div>
                    </div>
                  </div>

                  {/* Results */}
                  <div className="flex flex-col justify-between space-y-5 rounded-xl bg-muted/50 p-5">
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-foreground">Projected revenue impact</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <span className="block text-[11px] font-medium text-muted-foreground">Current projected</span>
                          <span className="block text-xl font-semibold tabular-nums text-muted-foreground">
                            ${Math.round(currentProjectedRevenue).toLocaleString()}/mo
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span className="block text-[11px] font-medium text-primary-strong">Target projected</span>
                          <span className="block text-xl font-semibold tabular-nums text-primary-strong">
                            ${Math.round(targetProjectedRevenue).toLocaleString()}/mo
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
                      <div className="space-y-0.5">
                        <span className="block text-[11px] font-medium text-muted-foreground">Monthly revenue increase</span>
                        <p className="text-2xl font-semibold tabular-nums text-primary-strong">
                          +${Math.round(revenueIncrease).toLocaleString()}
                        </p>
                      </div>
                      <Badge className="rounded-full border-none bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary-strong">
                        +{percentageIncrease.toFixed(0)}%
                      </Badge>
                    </div>

                    <p className="text-center text-[11px] text-muted-foreground">
                      Annualized practice revenue increase of{" "}
                      <strong className="font-semibold text-foreground">
                        +${Math.round(revenueIncrease * 12).toLocaleString()}
                      </strong>{" "}
                      per year.
                    </p>
                  </div>
                </div>
              </section>
            </TabsContent>
          </Tabs>
          </div>
        )}
      </div>

      {/* Preferred Time Override Modal */}
      <Dialog open={isOverrideModalOpen} onOpenChange={setIsOverrideModalOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle>Set preferred time override</DialogTitle>
            <DialogDescription>
              Set a manual preferred appointment time for {selectedClient?.name}. This will override the auto-analyzed time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Preferred appointment time
              </label>
              <Input
                placeholder="e.g., Tuesdays at 10:00 AM"
                value={overrideTimeValue}
                onChange={(e) => setOverrideTimeValue(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Leave blank to clear the override and use the auto-analyzed time.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsOverrideModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveOverride}>
              Save override
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Custom Rate Modal */}
      <Dialog open={isCustomRateModalOpen} onOpenChange={setIsCustomRateModalOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle>Set custom standard rate</DialogTitle>
            <DialogDescription>
              Enter a custom standard session rate ($) for {selectedClient?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Standard rate ($)
              </label>
              <Input
                type="number"
                placeholder="e.g., 75"
                value={customRateValue}
                onChange={(e) => setCustomRateValue(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsCustomRateModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveCustomRate}>
              Save rate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Booking Modal */}
      <QuickBookDialog
        clientId={bookingClientId}
        open={isBookingModalOpen}
        onOpenChange={setIsBookingModalOpen}
        onSuccess={() => {
          setIsBookingModalOpen(false);
          fetchData();
        }}
      />

      <ConfirmDialog
        open={showEmailConfirm}
        onOpenChange={setShowEmailConfirm}
        title="Send onboarding emails"
        description={`Are you sure you want to send onboarding emails to ${emailConfirmCount} clients?`}
        onConfirm={executeSendEmails}
      />

      {/* Sticky bulk actions bar */}
      {selectedWeeklyClients.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-50 w-full max-w-3xl -translate-x-1/2 px-4 animate-in slide-in-from-bottom-4 duration-300">
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-card/95 p-3 text-foreground shadow-md backdrop-blur-md sm:flex-row">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary-strong">
                {selectedWeeklyClients.length}
              </div>
              <div>
                <p className="text-[13px] font-medium text-foreground">Bulk actions</p>
                <p className="text-[11px] text-muted-foreground">Apply changes to the selected clients</p>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              {/* Bulk target rate */}
              <Select onValueChange={(val) => handleBulkSetTargetRate(parseInt(val))} disabled={bulkActionLoading}>
                <SelectTrigger className="h-8 w-[120px] rounded-lg border-border bg-card text-xs font-medium">
                  <SelectValue placeholder="Set target" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-card text-foreground">
                  {RATE_OPTIONS.filter(opt => opt.value !== -1).map(opt => (
                    <SelectItem key={opt.value} value={opt.value.toString()} className="text-[13px]">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Bulk follow-up state */}
              <Select onValueChange={(val) => handleBulkSetClosed(val === "closed")} disabled={bulkActionLoading}>
                <SelectTrigger className="h-8 w-[130px] rounded-lg border-border bg-card text-xs font-medium">
                  <SelectValue placeholder="Follow-up" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border bg-card text-foreground">
                  <SelectItem value="open" className="text-[13px]">Open</SelectItem>
                  <SelectItem value="closed" className="text-[13px] text-muted-foreground">Closed — don't follow up</SelectItem>
                </SelectContent>
              </Select>

              {/* Bulk onboarding */}
              <Button
                size="sm"
                onClick={handleBulkSendOnboardingClick}
                disabled={bulkActionLoading}
                className="h-8 gap-1.5 rounded-lg text-xs"
              >
                {bulkActionLoading ? <Loader2 className="animate-spin" size={12} /> : <Send size={12} />}
                Onboard
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearWeeklyClients}
                className="h-8 rounded-lg px-3 text-xs text-muted-foreground"
              >
                Clear
              </Button>
            </div>
          </div>
        </div>
      )}
      </>
  );
}

const ClientAuditPage = () => (
  <AppLayout variant="wide">
    <ClientAuditTool />
  </AppLayout>
);

export default ClientAuditPage;