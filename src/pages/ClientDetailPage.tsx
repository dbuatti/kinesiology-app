import { useState, useEffect, useMemo, type MouseEvent } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import ClientIntakeSummary from "@/components/crm/ClientIntakeSummary";
import { getClientRollups } from "@/utils/crm-utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Loader2,
  Briefcase,
  Heart,
  Baby,
  Activity,
  Edit3,
  Trash2,
  MoreHorizontal,
  FlaskConical,
  TrendingUp,
  Brain,
  LayoutDashboard,
  History,
  ArrowRight,
  Sparkles,
  Plus,
  Link as LinkIcon,
  Zap,
  Send,
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Info,
  User,
  CreditCard,
  LayoutGrid,
  CalendarClock,
  Mic,
  Table2,
  Stethoscope,
  Bot,
  ScrollText,
} from "lucide-react";
import { format } from "date-fns";
import { Client, Appointment } from "@/types/crm";
import { parseClientJournal } from "@/utils/journal-helper";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import AppointmentForm from "@/components/crm/AppointmentForm";
import ClientForm from "@/components/crm/ClientForm";
import { showSuccess, showError } from "@/utils/toast";
import { cn } from "@/lib/utils";

import { useRecentClients } from "@/hooks/use-recent-clients";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ClientProgressTab from "@/components/crm/ClientProgressTab";
import ClientProfileCard from "@/components/crm/ClientProfileCard";
import AppLayout from "@/components/crm/AppLayout";
import { generateAICasePrompt } from "@/utils/summary-generator";
import QuickAssessmentModal from "@/components/crm/QuickAssessmentModal";
import PageHeader from "@/components/shared/PageHeader";
import { useClientGridData } from "@/hooks/useClientGridData";
import ClientGridSummaryTab from "@/components/crm/ClientGridSummaryTab";
import ClientHistoryMatrixTab from "@/components/crm/ClientHistoryMatrixTab";
import ClientAppointmentCard from "@/components/crm/ClientAppointmentCard";
import ClientAssistantTab from "@/components/crm/ClientAssistantTab";
import BeliefShiftingSheet from "@/components/crm/BeliefShiftingSheet";

interface VoiceHistoryEntry {
  key: string;
  date: Date;
  time: string | null;
  discipline?: string | null;
  cost: number | null;
  paid: boolean;
  free: boolean;
  url: string | null;
}

interface VoiceLessonRow {
  id?: string;
  notionUrl?: string | null;
  date?: string | null;
  time?: string | null;
  studentEmail?: string | null;
  paymentStatus?: string | null;
  cost?: number | null;
  discipline?: string | null;
}

interface VoiceBookingRow {
  calcom_booking_id?: string | null;
  lesson_date?: string | null;
  lesson_time?: string | null;
  cost?: number | null;
  status?: string | null;
  discipline?: string | null;
}

const ClientDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Tab selection is internal state (initialised once from the URL) so
  // switching tabs doesn't change the URL search params — which would
  // remount the whole page via MainLayout's pathname+search key.
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "overview");
  // Keep the URL in sync with the active tab for shareability, but via
  // history.replaceState so React Router (and MainLayout's pathname+search
  // key) don't see a navigation — switching tabs stays instant, no remount.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeTab && activeTab !== "overview") url.searchParams.set("tab", activeTab);
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url.toString());
  }, [activeTab]);
  
  const [client, setClient] = useState<Client | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [appOpen, setAppOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [, setAiCopying] = useState(false);
  const [, setLinkCopying] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [syncingKit, setSyncingKit] = useState(false);
  const [syncingStripe, setSyncingStripe] = useState(false);
  const [syncingNotion, setSyncingNotion] = useState(false);
  const [generatingLink, setGeneratingLink] = useState<string | null>(null);
  const [assessmentModal, setAssessmentModal] = useState<{ open: boolean; type: 'bolt' | 'coherence' } | null>(null);
  const [beliefOpen, setBeliefOpen] = useState(false);
  const [contactLogOpen, setContactLogOpen] = useState(false);
  const [contactLogNote, setContactLogNote] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const [voiceHistory, setVoiceHistory] = useState<VoiceHistoryEntry[]>([]);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [showAllVoice, setShowAllVoice] = useState(false);
  const { addRecentClient } = useRecentClients();
  const { gridFor } = useClientGridData(appointments);

  const voiceOutstanding = useMemo(() =>
    voiceHistory.reduce((sum, l) => sum + (l.free || l.paid ? 0 : (l.cost ?? 0)), 0),
  [voiceHistory]);

  const nextAppointment = useMemo(() => {
    const now = new Date();
    const upcoming = appointments
      .filter(a => a.date >= now && a.status !== 'Cancelled')
      .sort((a, b) => a.date.getTime() - b.date.getTime());
    return upcoming[0] || null;
  }, [appointments]);

  const loadVoiceHistory = async (email: string) => {
    setVoiceLoading(true);
    try {
      const entries: VoiceHistoryEntry[] = [];
      const seen = new Set<string>();
      const slotKey = (date: string, time: string | null) => {
        const m = (time || "").match(/^(\d+):(\d+)\s*(AM|PM)/i);
        return m ? `${date}|${m[1]}:${m[2]}` : date;
      };
      // Notion lessons are the primary record (carry URL + payment status).
      const { data: lessonsRes } = await supabase.functions.invoke("voice-lessons");
      for (const l of (lessonsRes?.lessons || []) as VoiceLessonRow[]) {
        if (!l.date || !l.studentEmail || String(l.studentEmail).toLowerCase() !== email.toLowerCase()) continue;
        const sk = slotKey(l.date, l.time || null);
        if (seen.has(sk)) continue;
        seen.add(sk);
        const ps = (l.paymentStatus || "").toLowerCase();
        const paid = ps.includes("paid") && !ps.includes("unpaid");
        const cost = l.cost ?? null;
        entries.push({
          key: `n-${l.id}`,
          date: new Date(l.date),
          time: l.time || null,
          discipline: l.discipline || null,
          cost,
          paid,
          free: cost === 0,
          url: l.notionUrl || null,
        });
      }
      // voice_bookings rows fill the gaps (Cal.com lessons without a Notion page yet).
      const { data: vbs } = await supabase
        .from("voice_bookings")
        .select("calcom_booking_id, lesson_date, lesson_time, cost, status, discipline")
        .eq("student_email", email)
        .order("lesson_date", { ascending: false });
      for (const vb of (vbs || []) as VoiceBookingRow[]) {
        if (!vb.lesson_date) continue;
        const sk = slotKey(vb.lesson_date, vb.lesson_time || null);
        if (seen.has(sk)) continue;
        seen.add(sk);
        entries.push({
          key: `t-${vb.calcom_booking_id}`,
          date: new Date(`${vb.lesson_date}T12:00:00`),
          time: vb.lesson_time || null,
          discipline: vb.discipline || null,
          cost: vb.cost ?? null,
          paid: vb.status === "paid",
          free: vb.cost === 0,
          url: null,
        });
      }
      entries.sort((a, b) => b.date.getTime() - a.date.getTime());
      setVoiceHistory(entries);
    } catch (err) {
      console.error("Failed to load voice history:", err);
      setVoiceHistory([]);
    } finally {
      setVoiceLoading(false);
    }
  };

  const fetchClientData = async () => {
    try {
      const { data: clientData, error: clientError } = await supabase
        .from('clients')
        .select('*')
        .eq('id', id)
        .single();

      if (clientError) throw clientError;

      const { data: appData, error: appError } = await supabase
        .from('appointments')
        .select('*')
        .eq('client_id', id)
        .neq('status', 'Cancelled')
        .order('date', { ascending: false });

      if (appError) throw appError;

      const mappedClient = {
        ...clientData,
        born: clientData.born ? new Date(clientData.born) : null,
        suburbs: clientData.suburbs || []
      } as unknown as Client;

      setClient(mappedClient);
      addRecentClient({ id: mappedClient.id, name: mappedClient.name });

      setAppointments((appData || []).map(a => ({
        ...a,
        date: new Date(a.date)
      })) as unknown as Appointment[]);

      if (clientData.email) {
        await loadVoiceHistory(clientData.email);
      }

    } catch (err) {
      console.error("Error fetching client details:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePaymentLink = async (e: MouseEvent, app: Appointment) => {
    e.preventDefault();
    e.stopPropagation();
    if (!client) return;
    
    setGeneratingLink(app.id);
    try {
      const { data, error } = await supabase.functions.invoke('stripe-manager', {
        body: { 
          action: 'create-checkout', 
          clientId: client.id,
          appointmentId: app.id,
          clientData: client
        }
      });

      if (error) throw error;

      if (data.url) {
        // Update the appointment with the link silently
        await supabase.from('appointments').update({ payment_link: data.url }).eq('id', app.id);
        window.open(data.url, '_blank');
        showSuccess("Payment link generated!");
        fetchClientData();
      }
    } catch (err) {
      showError(err.message || "Failed to generate link. Ensure client is synced to Stripe.");
    } finally {
      setGeneratingLink(null);
    }
  };

  const handleSyncToStripe = async () => {
    if (!client) return;
    setSyncingStripe(true);
    try {
      const { data, error } = await supabase.functions.invoke('stripe-manager', {
        body: { 
          action: 'sync-customer', 
          clientId: client.id,
          clientData: client
        }
      });

      if (error) throw error;

      if (data.stripeCustomerId) {
        await supabase
          .from('clients')
          .update({ stripe_customer_id: data.stripeCustomerId })
          .eq('id', client.id);
        
        showSuccess(`Synced ${client.name} to Stripe!`);
        fetchClientData();
      }
    } catch (err) {
      showError(err.message || "Failed to sync to Stripe.");
    } finally {
      setSyncingStripe(false);
    }
  };

  const handleSyncToNotion = async () => {
    if (!client) return;
    setSyncingNotion(true);
    try {
      const { error } = await supabase.functions.invoke('sync-to-notion', {
        body: {
          clientId: client.id,
          origin: window.location.origin
        }
      });

      if (error) throw error;

      showSuccess(`Synced ${client.name} to Notion Client Database!`);
      fetchClientData();
    } catch (err) {
      showError(err.message || "Failed to sync to Notion.");
    } finally {
      setSyncingNotion(false);
    }
  };

  const handleCopyOnboardingLink = () => {
    if (!client) return;
    setLinkCopying(true);
    const url = `${window.location.origin}/onboarding/${client.id}`;
    navigator.clipboard.writeText(url);
    showSuccess("Onboarding link copied to clipboard!");
    setTimeout(() => setLinkCopying(false), 2000);
  };

  const handleLogContact = async () => {
    if (!client || !contactLogNote.trim()) return;
    setSavingContact(true);
    try {
      const currentLog = client.contact_log || [];
      const entry = { timestamp: new Date().toISOString(), note: contactLogNote.trim() };
      const updatedLog = [...currentLog, entry];
      const { error } = await supabase
        .from('clients')
        .update({ contact_log: updatedLog })
        .eq('id', client.id);
      if (error) throw error;
      setContactLogNote("");
      setContactLogOpen(false);
      showSuccess("Contact logged");
      fetchClientData();
    } catch (err) {
      showError(err.message || "Failed to log contact");
    } finally {
      setSavingContact(false);
    }
  };

  const handleSendOnboardingEmail = async () => {
    if (!client) return;
    setSendingEmail(true);
    try {
      // Find the soonest upcoming unpaid paid appointment to pass as context
      const relevantApp = appointments
        .filter(a => a.is_paid && !a.payment_received && new Date(a.date) >= new Date())
        .sort((a, b) => a.date.getTime() - b.date.getTime())[0];

      const { error } = await supabase.functions.invoke('send-manual-onboarding', {
        body: { 
          clientId: client.id,
          appointmentId: relevantApp?.id 
        }
      });
      if (error) throw error;
      showSuccess(`Onboarding email sent to ${client.email}!`);
    } catch (err) {
      showError(err.message || "Failed to send onboarding email.");
    } finally {
      setSendingEmail(false);
    }
  };

  const handleManualKitSync = async () => {
    if (!client) return;
    setSyncingKit(true);
    try {
      const { error } = await supabase.functions.invoke('sync-to-kit', {
        body: { record: client }
      });
      if (error) throw error;
      showSuccess(`Successfully synced ${client.name} to Kit!`);
    } catch (err) {
      showError(err.message || "Failed to sync to Kit.");
    } finally {
      setSyncingKit(false);
    }
  };

  const handleCopyForAI = () => {
    if (!client || appointments.length === 0) return;
    setAiCopying(true);
    const prompt = generateAICasePrompt(client, appointments);
    navigator.clipboard.writeText(prompt);
    showSuccess("Deep case data formatted and copied for AI analysis!");
    setTimeout(() => setAiCopying(false), 2000);
  };

  const executeDelete = async () => {
    setShowDeleteConfirm(false);
    try {
      const { error = null } = await supabase.from('clients').delete().eq('id', id);
      if (error) throw error;
      showSuccess("Client deleted successfully");
      navigate('/clients');
    } catch (err) {
      showError(err.message || "Failed to delete client");
    }
  };

  useEffect(() => {
    fetchClientData();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [id]);

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="animate-spin text-muted-foreground" size={22} />
    </div>
  );

  if (!client) return (
    <AppLayout variant="workspace">
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
          <User size={28} className="text-muted-foreground" />
        </div>
        <p className="text-muted-foreground font-semibold text-sm">Client not found</p>
        <Button variant="outline" size="sm" onClick={() => navigate("/clients")} className="rounded-lg text-[13px] gap-2">
          <ArrowLeft size={14} /> Back to people
        </Button>
      </div>
    </AppLayout>
  );

  const rollups = getClientRollups(appointments);

  const daysUntil = (d: Date): string => {
    const diff = Math.ceil((d.getTime() - Date.now()) / 86400000);
    if (diff <= 0) return "Today";
    if (diff === 1) return "Tomorrow";
    return `In ${diff} days`;
  };

  return (
    <AppLayout variant="workspace">
      <div className="space-y-6">
        <PageHeader 
          title={client.name}
          subtitle="Client profile, sessions and clinical history."
          icon={User}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="h-9 rounded-lg px-3.5 text-[13px] font-medium shadow-sm"
                onClick={() => setAssessmentModal({ open: true, type: 'bolt' })}
              >
                <FlaskConical size={14} className="mr-1.5" /> Log BOLT
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-lg border-border px-3.5 text-[13px] font-medium"
                onClick={() => setAssessmentModal({ open: true, type: 'coherence' })}
              >
                <Activity size={14} className="mr-1.5" /> Log COH
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-lg border-border px-3.5 text-[13px] font-medium"
                onClick={() => setBeliefOpen(true)}
              >
                <Brain size={14} className="mr-1.5" /> Belief shifting
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-lg border-border px-3.5 text-[13px] font-medium"
              >
                <Link to={`/clients/${client.id}/log`}>
                  <ScrollText size={14} className="mr-1.5" /> Full log
                </Link>
              </Button>
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="w-[95vw] max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
                  <div className="p-5 sm:p-6">
                    <DialogHeader className="mb-6">
                      <DialogTitle className="font-serif text-xl font-medium tracking-tight">Edit client profile</DialogTitle>
                      <DialogDescription className="text-[13px]">Update the personal and clinical details for this client.</DialogDescription>
                    </DialogHeader>
                    <ClientForm
                      initialData={client}
                      onSuccess={() => {
                        setEditOpen(false);
                        fetchClientData();
                      }}
                    />
                  </div>
                </DialogContent>
              </Dialog>

              <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="rounded-lg h-9 w-9" aria-label="More client actions" title="More client actions" >
                          <MoreHorizontal size={18} />
                      </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-xl p-1.5 border-border/60 bg-card shadow-md">
                      <DropdownMenuItem
                        onClick={() => setEditOpen(true)}
                        className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]"
                      >
                        <Edit3 size={15} className="text-primary" /> Edit profile
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => navigate("/clients")}
                        className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]"
                      >
                        <ArrowLeft size={15} className="text-primary" /> Back to people
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="my-1.5" />
                      <DropdownMenuItem
                        onClick={handleSendOnboardingEmail}
                        disabled={sendingEmail || !client.email}
                        className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]"
                      >
                        {sendingEmail ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} className="text-primary" />}
                        Send onboarding email
                      </DropdownMenuItem>
                      {client.notion_link && (
                        <DropdownMenuItem
                          onClick={() => window.open(client.notion_link!, '_blank')}
                          className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]"
                        >
                          <ExternalLink size={15} className="text-primary" /> Open in Notion
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={handleCopyOnboardingLink} className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]">
                        <LinkIcon size={15} className="text-primary" /> Copy onboarding link
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleCopyForAI} className="rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]">
                        <Sparkles size={15} className="text-primary" /> Copy AI case prompt
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="my-1.5" />
                      <DropdownMenuItem 
                          className="text-destructive focus:text-destructive rounded-lg py-2 px-3 cursor-pointer flex items-center gap-2.5 text-[13px]"
                          onClick={() => setShowDeleteConfirm(true)}
                      >
                          <Trash2 size={15} /> Delete client
                      </DropdownMenuItem>
                  </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex justify-center mb-6">
            <TabsList className="flex w-full justify-start overflow-x-auto no-scrollbar sm:w-auto sm:inline-grid sm:grid-cols-6 h-11 sm:h-10 bg-muted/60 p-1 rounded-xl shadow-xs">
            <TabsTrigger value="overview" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <LayoutDashboard size={14} /> <span>Overview</span>
            </TabsTrigger>
            <TabsTrigger value="appointments" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <History size={14} /> <span>Appointments</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <Table2 size={14} /> <span>History</span>
            </TabsTrigger>
            <TabsTrigger value="grid" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <LayoutGrid size={14} /> <span>Grid</span>
            </TabsTrigger>
            <TabsTrigger value="progress" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <TrendingUp size={14} /> <span>Progress</span>
            </TabsTrigger>
            <TabsTrigger value="assistant" className="flex items-center gap-1.5 shrink-0 rounded-lg h-9 sm:h-8 px-3 font-medium text-[12px] hover:text-foreground">
              <Bot size={14} /> <span>Assistant</span>
            </TabsTrigger>
          </TabsList>
          </div>

          <TabsContent value="overview" className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Identity & Contact */}
              <div className="order-last space-y-5 lg:order-none lg:col-span-4">
                <ClientProfileCard client={client} />

                <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                  <CardHeader className="px-5 py-3.5 border-b border-border/60">
                    <CardTitle className="text-[13px] font-semibold tracking-tight text-foreground flex items-center gap-2">
                      <Zap size={15} className="text-primary" /> Integrations
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-primary">
                          <Mail size={14} />
                        </div>
                        <span className="text-[13px] font-medium text-foreground">Kit</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={handleManualKitSync}
                        disabled={syncingKit}
                        className="h-7 px-2 text-[12px] font-medium text-primary-strong hover:bg-primary/10"
                        title="Sync client to Kit"
                      >
                        {syncingKit ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} className="mr-1.5" />}
                        Sync
                      </Button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-primary">
                          <CreditCard size={14} />
                        </div>
                        <span className="text-[13px] font-medium text-foreground">Stripe</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn("text-[11px] font-medium", client.stripe_customer_id ? "text-primary-strong" : "text-muted-foreground")}>
                          {client.stripe_customer_id ? "Linked" : "Not linked"}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleSyncToStripe}
                          disabled={syncingStripe}
                          className="h-7 px-2 text-[12px] font-medium text-primary-strong hover:bg-primary/10"
                          title="Sync client to Stripe"
                        >
                          {syncingStripe ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} className="mr-1.5" />}
                          Sync
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-primary">
                          <ExternalLink size={14} />
                        </div>
                        <span className="text-[13px] font-medium text-foreground">Notion</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={cn("text-[11px] font-medium", client.notion_link ? "text-primary-strong" : "text-muted-foreground")}>
                          {client.notion_link ? "Linked" : "Not linked"}
                        </span>
                        {client.notion_link && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => window.open(client.notion_link!, '_blank')}
                            className="h-8 w-8 text-primary-strong rounded-lg hover:bg-primary/10"
                            title="Open in Notion"
                            aria-label="Open in Notion"
                          >
                            <ExternalLink size={14} />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleSyncToNotion}
                          disabled={syncingNotion}
                          className="h-7 px-2 text-[12px] font-medium text-primary-strong hover:bg-primary/10"
                          title="Sync client to Notion"
                        >
                          {syncingNotion ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} className="mr-1.5" />}
                          Sync
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-primary-strong">
                          <ShieldCheck size={14} />
                        </div>
                        <span className="text-[13px] font-medium text-foreground">Onboarding</span>
                      </div>
                      <Badge className="border-none bg-primary/10 text-primary-strong text-[11px] font-medium">
                        Complete
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                  <CardHeader className="px-5 py-3.5 border-b border-border/60">
                    <CardTitle className="text-[13px] font-semibold tracking-tight text-foreground">Contact & background</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 space-y-1">
                    {client.occupation && (
                      <div className="flex items-center gap-2.5 py-1.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <Briefcase size={14} />
                        </div>
                        <span className="text-[13px] text-foreground font-medium">{client.occupation}</span>
                      </div>
                    )}
                    {client.marital_status && (
                      <div className="flex items-center gap-2.5 py-1.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <Heart size={14} />
                        </div>
                        <span className="text-[13px] text-foreground font-medium">{client.marital_status}</span>
                      </div>
                    )}
                    {client.children && (
                      <div className="flex items-center gap-2.5 py-1.5">
                        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <Baby size={14} />
                        </div>
                        <span className="text-[13px] text-foreground font-medium">Children: {client.children}</span>
                      </div>
                    )}
                    {(client.occupation || client.marital_status || client.children) && <hr className="border-border/60 my-2" />}
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <Mail size={14} />
                      </div>
                      <span className="text-[13px] text-foreground font-medium break-all">{client.email || 'No email'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <Phone size={14} />
                      </div>
                      <span className="text-[13px] text-foreground font-medium tabular-nums">{client.phone || 'No phone'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 py-1.5">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground shrink-0">
                          <MapPin size={14} />
                      </div>
                      <div className="flex gap-1.5 flex-wrap text-[13px] text-foreground font-medium">
                        {client.suburbs.length > 0 ? client.suburbs.map(s => <span key={s}>{s}</span>) : 'No suburb'}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column: Clinical Profile & History */}
              <div className="lg:col-span-8 space-y-6">
                {nextAppointment && (
                  <Card className="border border-border/60 shadow-xs rounded-xl bg-card overflow-hidden">
                    <div className="p-5 flex flex-col md:flex-row md:items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary-strong flex items-center justify-center shrink-0">
                        <CalendarClock size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[11px] font-medium text-muted-foreground">Next session</h3>
                          <Badge className="bg-primary/10 text-primary-strong border-none text-[11px] font-medium">
                            {daysUntil(nextAppointment.date)}
                          </Badge>
                        </div>
                        <p className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground mt-0.5">
                          {format(nextAppointment.date, "EEEE, MMM d · h:mm a")}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-medium">
                          {nextAppointment.name || `Session ${nextAppointment.display_id || nextAppointment.id.slice(0, 8)}`}
                        </p>
                      </div>
                      <Button asChild variant="outline" size="sm" className="rounded-lg h-9 px-3.5 font-medium text-[13px] shrink-0 border-border">
                        <Link to={`/appointments/${nextAppointment.id}`}>
                          Open session <ArrowRight size={14} className="ml-1.5" />
                        </Link>
                      </Button>
                    </div>
                  </Card>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                  <Card className="border border-border/60 shadow-xs rounded-xl bg-card">
                    <CardHeader className="p-4 pb-1.5">
                      <CardTitle className="text-[11px] font-medium flex items-center gap-1.5 text-muted-foreground">
                        <Activity size={13} className="text-primary" /> Sessions so far
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">{rollups.totalSessions}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{rollups.totalSessions > 0 ? `Last: ${rollups.lastAppointment}` : "No sessions yet"}{rollups.upcomingSessions > 0 && ` · ${rollups.upcomingSessions} booked`}</p>
                    </CardContent>
                  </Card>
                  
                  <Card className="border border-border/60 shadow-xs rounded-xl bg-card">
                    <CardHeader className="p-4 pb-1.5">
                      <CardTitle className="text-[11px] font-medium flex items-center gap-1.5 text-muted-foreground">
                        <FlaskConical size={13} className="text-primary" /> Latest BOLT
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <p className={cn(
                        "text-[18px] font-semibold tabular-nums",
                        appointments.find(a => a.bolt_score)?.bolt_score ? (appointments.find(a => a.bolt_score)!.bolt_score! >= 25 ? "text-primary-strong" : "text-chart-destructive") : "text-muted-foreground"
                      )}>
                        {appointments.find(a => a.bolt_score)?.bolt_score ? `${appointments.find(a => a.bolt_score)!.bolt_score}s` : "N/A"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Target 40s</p>
                    </CardContent>
                  </Card>

                  <Card className="border border-border/60 shadow-xs rounded-xl bg-card">
                    <CardHeader className="p-4 pb-1.5">
                      <CardTitle className="text-[11px] font-medium flex items-center gap-1.5 text-muted-foreground">
                        <Brain size={13} className="text-primary" /> Latest coherence
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">
                        {appointments.find(a => a.coherence_score)?.coherence_score?.toFixed(2) || "N/A"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Autonomic sync ratio</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Clinical Tracking Panel */}
                <Card className="border border-border/60 shadow-xs rounded-xl bg-card overflow-hidden">
                  <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                    <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                      <Stethoscope size={15} className="text-primary" /> Clinical tracking
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-5">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-muted-foreground">Status</span>
                        <Badge className={cn("text-[11px] font-medium border-none w-fit",
                          client.status === 'Active' ? "bg-primary/10 text-primary-strong" :
                          client.status === 'On Hold' ? "bg-warning/10 text-warning-strong" :
                          client.status === 'Completed Programme' ? "bg-primary/10 text-primary-strong" :
                          client.status === 'Inactive' ? "bg-muted text-muted-foreground" :
                          "bg-muted text-muted-foreground"
                        )}>
                          {client.status || 'Not set'}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">Programme</span>
                        <span className="text-[13px] font-medium text-foreground block">{client.programme || '—'}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">First session</span>
                        <span className="text-[13px] font-medium text-foreground block tabular-nums">{client.first_session_date ? format(new Date(client.first_session_date), "MMM d, yyyy") : '—'}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">Last session</span>
                        <span className="text-[13px] font-medium text-foreground block tabular-nums">{client.most_recent_session ? format(new Date(client.most_recent_session), "MMM d, yyyy") : '—'}</span>
                      </div>
                    </div>
                    {client.corrections_holding && (
                      <div className="mt-4 pt-4 border-t border-border/60">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-medium text-muted-foreground">Corrections holding:</span>
                          <Badge className={cn("text-[11px] font-medium border-none",
                            client.corrections_holding?.includes('holding well') ? "bg-primary/10 text-primary-strong" :
                            client.corrections_holding?.includes('Partially') ? "bg-warning/10 text-warning-strong" :
                            "bg-chart-destructive/10 text-chart-destructive"
                          )}>
                            {client.corrections_holding}
                          </Badge>
                        </div>
                      </div>
                    )}
                    {client.priority_pathways && (
                      <div className="mt-3">
                        <span className="text-[11px] font-medium text-muted-foreground">Priority pathways</span>
                        <p className="text-[13px] text-foreground mt-1">{client.priority_pathways}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Voice Studio — voice lessons matched to this client's email.
                    Left out for kinesiology-only people with no lessons. */}
                {(voiceHistory.length > 0 || (client.practices ?? []).some((p) => p !== 'kinesiology')) && (
                <Card className="border border-border/60 shadow-xs rounded-xl bg-card overflow-hidden">
                  <CardHeader className="bg-muted/40 border-b border-border/60 flex flex-row items-center justify-between space-y-0 px-5 py-3">
                    <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                      <Mic size={15} className="text-chart-destructive" /> Voice studio
                    </CardTitle>
                    {!voiceLoading && voiceHistory.length > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-muted text-foreground border-none font-medium text-[11px] tabular-nums">{voiceHistory.length} lessons</Badge>
                        {voiceOutstanding > 0 && (
                          <Badge className="bg-chart-destructive/10 text-chart-destructive border-none font-medium text-[11px] tabular-nums">${voiceOutstanding} outstanding</Badge>
                        )}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="p-5">
                    {voiceLoading ? (
                      <div className="flex items-center justify-center py-6 text-muted-foreground gap-2 text-[13px]">
                        <Loader2 size={16} className="animate-spin" /> Loading voice lessons…
                      </div>
                    ) : voiceHistory.length === 0 ? (
                      <p className="text-[13px] text-muted-foreground py-6 px-4 text-center border border-dashed border-border rounded-xl">
                        {client.email ? `No voice lessons found for ${client.email}.` : "No email on this client — add one to match voice lessons."}
                      </p>
                    ) : (
                      <div>
                        <div className="divide-y divide-border/60">
                        {(showAllVoice ? voiceHistory : voiceHistory.slice(0, 3)).map((l) => (
                          <div key={l.key} className="flex items-center gap-3 py-2.5 first:pt-0">
                            <div className="w-8 h-8 rounded-lg bg-chart-destructive/10 flex items-center justify-center shrink-0">
                              <Mic size={14} className="text-chart-destructive" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[13px] font-medium text-foreground tabular-nums">{format(l.date, "EEE, MMM d, yyyy")}</span>
                                {l.discipline && (
                                  <Badge className={cn("text-[11px] font-medium border-none px-2 py-0 h-4",
                                    l.discipline === "piano" ? "bg-primary/10 text-primary-strong" : "bg-chart-destructive/10 text-chart-destructive")}>
                                    {l.discipline}
                                  </Badge>
                                )}
                              </div>
                              {l.time && <p className="text-[11px] text-muted-foreground tabular-nums">{l.time}</p>}
                            </div>
                            <div className="text-right shrink-0">
                              <div className={cn("text-[13px] font-semibold tabular-nums", l.free ? "text-muted-foreground" : l.paid ? "text-primary-strong" : "text-chart-destructive")}>
                                {l.free ? "Free" : `$${l.cost ?? ""}`}
                              </div>
                              <div className="text-[11px] font-medium text-muted-foreground">
                                {l.free ? "Complimentary" : l.paid ? "Paid" : "Unpaid"}
                              </div>
                            </div>
                            {l.url && (
                              <a href={l.url} target="_blank" rel="noopener noreferrer"
                                 className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                                 title="Open lesson in Notion" aria-label="Open lesson in Notion">
                                <ExternalLink size={14} />
                              </a>
                            )}
                          </div>
                        ))}
                        </div>
                        {voiceHistory.length > 3 && (
                          <button
                            onClick={() => setShowAllVoice((v) => !v)}
                            className="w-full text-center text-[12px] font-medium text-primary hover:underline pt-2.5 pb-0.5"
                          >
                            {showAllVoice ? "Show less" : `Show all ${voiceHistory.length} lessons`}
                          </button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
                )}

                {/* The client's onboarding answers, read-only */}
                <ClientIntakeSummary
                  data={(client as unknown) as Record<string, unknown>}
                  clientId={client.id}
                />

                {/* Comprehensive Clinical Profile Section */}
                <div className="space-y-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary-strong flex items-center justify-center shrink-0">
                      <ShieldAlert size={16} />
                    </div>
                    <h2 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">Clinical profile</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <Activity size={14} className="text-muted-foreground" /> Medical history & injuries
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <p className="text-[13px] text-foreground leading-relaxed whitespace-pre-wrap">
                          {client.medical_history || "No medical history recorded."}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <Zap size={14} className="text-muted-foreground" /> Medications & supplements
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <p className="text-[13px] text-foreground leading-relaxed whitespace-pre-wrap">
                          {client.medications_supplements || "No medications recorded."}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <ShieldAlert size={14} className="text-muted-foreground" /> Emergency contact
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5 space-y-3">
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Contact name</p>
                          <p className="text-[13px] font-medium text-foreground">{client.emergency_contact_name || "Not provided"}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Contact phone</p>
                          <p className="text-[13px] font-medium text-foreground tabular-nums">{client.emergency_contact_phone || "Not provided"}</p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <TrendingUp size={14} className="text-muted-foreground" /> Baseline health vitals
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Stress level</p>
                            <p className="text-[18px] font-semibold tabular-nums text-primary-strong">{client.current_stress_level || "—"} / 10</p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium text-muted-foreground">Sleep quality</p>
                            <p className="text-[13px] font-medium text-foreground">{client.sleep_quality || "Not set"}</p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-[11px] font-medium text-muted-foreground">Digestive health</p>
                            <p className="text-[13px] font-medium text-foreground">{client.digestive_health || "Not set"}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <Info size={14} className="text-muted-foreground" /> Referral source
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <p className="text-[13px] font-medium text-foreground">{client.referral_source || "Not recorded"}</p>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <CalendarClock size={14} className="text-muted-foreground" /> Availability notes
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <p className="text-[13px] text-muted-foreground whitespace-pre-wrap leading-relaxed">
                          {client.availability_notes || "No availability notes recorded."}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border border-border/60 shadow-xs bg-card rounded-xl overflow-hidden">
                      <CardHeader className="bg-muted/40 border-b border-border/60 px-5 py-3">
                        <CardTitle className="text-[13px] font-semibold text-foreground flex items-center gap-2">
                          <History size={14} className="text-muted-foreground" /> Practitioner journal
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-5">
                        <p className="text-[13px] text-muted-foreground whitespace-pre-wrap leading-relaxed">
                          {parseClientJournal(client.journal).notes || "No personal reflections recorded."}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <div className="border-t border-border/60 pt-6 mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-[15px] font-semibold text-foreground flex items-center gap-2">
                      <Phone size={14} className="text-muted-foreground" />
                      Contact log
                    </h3>
                    <Dialog open={contactLogOpen} onOpenChange={setContactLogOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="h-8 rounded-lg text-[12px] font-medium border-border">
                          <Plus size={14} className="mr-1.5" /> Log contact
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="rounded-2xl sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle className="font-serif text-lg font-medium tracking-tight">Log contact with {client?.name}</DialogTitle>
                          <DialogDescription className="text-[13px] text-muted-foreground">
                            Record a phone call, message, or other outreach.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <textarea
                            value={contactLogNote}
                            onChange={(e) => setContactLogNote(e.target.value)}
                            placeholder="What was discussed? (e.g. Checked in re vasovagal syncope diagnosis)"
                            className="w-full min-h-[100px] rounded-lg border border-border bg-background p-3 text-[16px] md:text-[13px] resize-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                          />
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => setContactLogOpen(false)} className="h-9 rounded-lg text-[13px] border-border">
                              Cancel
                            </Button>
                            <Button size="sm" onClick={handleLogContact} disabled={savingContact || !contactLogNote.trim()} className="h-9 rounded-lg text-[13px]">
                              {savingContact ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Send size={14} className="mr-1.5" />}
                              Log contact
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                  {(!client.contact_log || client.contact_log.length === 0) ? (
                    <div className="text-[13px] text-muted-foreground py-8 text-center border border-dashed border-border rounded-xl">
                      No contact events logged yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border/60">
                      {client.contact_log.slice().reverse().map((entry: { timestamp: string; note: string }, i: number) => (
                        <div key={i} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                            <Phone size={14} className="text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] text-foreground leading-relaxed">{entry.note}</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                              {format(new Date(entry.timestamp), "MMM d, yyyy h:mm a")}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center pt-2">
                  <h3 className="text-[15px] font-semibold text-foreground">Recent activity</h3>
                  <Button variant="ghost" size="sm" className="text-muted-foreground font-medium text-[12px]" onClick={() => setActiveTab("appointments")}>
                    View all <ArrowRight size={14} className="ml-1" />
                  </Button>
                </div>

                <div className="grid gap-3">
                  {appointments.slice(0, 3).map(app => (
                    <ClientAppointmentCard
                      key={app.id}
                      app={app}
                      grid={gridFor[app.id]}
                      generatingLink={generatingLink}
                      onGeneratePaymentLink={handleGeneratePaymentLink}
                    />
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="appointments" className="space-y-5">
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground">Session history</h3>
              <Dialog open={appOpen} onOpenChange={setAppOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="border-border rounded-lg h-9 px-3.5 text-[13px] font-medium">
                    <Plus size={15} className="mr-1.5" /> Book session
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[95vw] max-w-[500px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
                  <div className="p-5 sm:p-6">
                    <DialogHeader className="mb-6">
                      <DialogTitle className="font-serif text-xl font-medium tracking-tight">Schedule new appointment</DialogTitle>
                      <DialogDescription className="text-[13px]">Book a new session for this client.</DialogDescription>
                    </DialogHeader>
                    <AppointmentForm 
                      initialClientId={id}
                      onSuccess={() => {
                        setAppOpen(false);
                        fetchClientData();
                      }} 
                    />
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {appointments.length === 0 ? (
              <div className="text-[13px] text-muted-foreground py-10 text-center border border-dashed border-border rounded-xl">
                No sessions booked yet.
              </div>
            ) : (
              <div className="grid gap-3">
                {appointments.map(app => (
                  <ClientAppointmentCard
                    key={app.id}
                    app={app}
                    grid={gridFor[app.id]}
                    showTag
                    generatingLink={generatingLink}
                    onGeneratePaymentLink={handleGeneratePaymentLink}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="grid" className="space-y-6">
            <ClientGridSummaryTab
              clientName={client?.name || "Client"}
              appointments={appointments}
              gridFor={gridFor}
            />
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <ClientHistoryMatrixTab
              clientName={client?.name || "Client"}
              appointments={appointments}
            />
          </TabsContent>

          <TabsContent value="progress">
            <ClientProgressTab
              client={client}
              appointments={appointments}
              onRefresh={fetchClientData}
            />
          </TabsContent>

          <TabsContent value="assistant">
            <ClientAssistantTab client={client} />
          </TabsContent>
        </Tabs>
      </div>

      {assessmentModal && client && (
        <QuickAssessmentModal 
          open={assessmentModal.open}
          onOpenChange={(open) => !open && setAssessmentModal(null)}
          clientId={client.id}
          clientName={client.name}
          type={assessmentModal.type}
          onComplete={fetchClientData}
        />
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title="Delete client"
        description="Are you sure you want to delete this client? This will remove all their appointments too."
        onConfirm={executeDelete}
      />
      <BeliefShiftingSheet
        open={beliefOpen}
        onClose={() => setBeliefOpen(false)}
        clientId={client.id}
        clientName={client.name}
      />
    </AppLayout>
  );
};

export default ClientDetailPage;