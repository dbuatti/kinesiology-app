
import EmptyState from "@/components/shared/EmptyState";
import { useState, useEffect, useMemo } from "react";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  MessageSquare,
  Sparkles,
  Trash2,
  Loader2,
  Brain,
  HelpCircle,
  Save,
  Calendar,
  Link as LinkIcon,
  Wand2,
  Fingerprint,
  ShieldAlert,
  PlusCircle,
  CheckCircle2,
  Zap,
  GraduationCap,
  RotateCcw,
  Target,
  MessageCircle,
  BookOpen,
  Lock,
  Wind,
  Layers,
  ArrowLeft,
} from "lucide-react";
import { format } from "date-fns";
import { showSuccess, showError } from "@/utils/toast";
import AppLayout from "@/components/crm/AppLayout";

import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PageHeader from "@/components/shared/PageHeader";
import { cn } from "@/lib/utils";

/** Shape of one AI extraction stored in practitioner_reflections.ai_extractions. */
interface JournalExtraction {
  type?: string;
  content?: string;
  status?: string;
  response?: string;
  [key: string]: unknown;
}

/** A practitioner_reflections row (untyped Supabase client). */
interface JournalReflection {
  id: string;
  category?: string | null;
  content?: string | null;
  created_at: string;
  response?: string | null;
  ai_extractions?: JournalExtraction[] | null;
  appointments?: {
    id?: string;
    clients?: { name?: string } | null;
  } | null;
}

/** An appointments row for the link picker. */
interface JournalAppointmentOption {
  id: string;
  name?: string | null;
  date?: string | null;
  clients?: { name?: string } | null;
}

/** A meetup question derived from a reflection or one of its extractions. */
interface MeetupQuestion {
  id: string;
  reflectionId: string;
  content?: string;
  date?: string;
  source: string;
  status: string;
  response?: string | null;
  clientName?: string;
  extractionIndex?: number;
}

/** Supabase PostgrestErrors are plain objects with a message, not Error instances. */
const errorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object" && err !== null && "message" in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
};

const CATEGORIES = [
  { id: 'General', icon: Lock, color: 'text-muted-foreground', bg: 'bg-muted' },
  { id: 'Meetup Question', icon: HelpCircle, color: 'text-chart-primary', bg: 'bg-muted' },
  { id: 'Doubt', icon: Brain, color: 'text-chart-destructive', bg: 'bg-muted' },
  { id: 'Reflection', icon: Sparkles, color: 'text-muted-foreground', bg: 'bg-muted' },
];

const JournalPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const preselectedAppId = location.state?.appointmentId;

  const [activeTab, setActiveTab] = useState("log");
  const [reflections, setReflections] = useState<JournalReflection[]>([]);
  const [appointments, setAppointments] = useState<JournalAppointmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isAddingAll, setIsAddingAll] = useState(false);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("General");
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(preselectedAppId || null);
  
  const [analyzingIds, setAnalyzingIds] = useState<Set<string>>(new Set());
  const [addingToBacklog, setAddingToBacklog] = useState<string | null>(null);
  
  const [respondingToId, setRespondingToId] = useState<string | null>(null);
  const [tempResponse, setTempResponse] = useState("");
  const [confirmAction, setConfirmAction] = useState<{callback: () => void; title: string; description: string} | null>(null);

  const fetchData = async () => {
    setError(null);
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [refRes, appRes] = await Promise.all([
        supabase
          .from('practitioner_reflections')
          .select('*, appointments(id, name, date, clients(name))')
          .order('created_at', { ascending: false }),
        supabase
          .from('appointments')
          .select('id, name, date, clients(name)')
          .order('date', { ascending: false })
          .limit(20)
      ]);

      if (refRes.error) throw refRes.error;
      if (appRes.error) throw appRes.error;

      setReflections(refRes.data || []);
      // Supabase infers the many-to-one `clients` embed as an array; normalise to one object.
      setAppointments((appRes.data || []).map((a) => ({
        ...a,
        clients: Array.isArray(a.clients) ? (a.clients[0] ?? null) : a.clients,
      })));
    } catch (err) {
      setError(errorMessage(err, "Failed to load journal data"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const meetupQuestions = useMemo(() => {
    const questions: MeetupQuestion[] = [];
    reflections.forEach(ref => {
      if (ref.category === 'Meetup Question') {
        questions.push({
          id: `manual-${ref.id}`,
          reflectionId: ref.id,
          content: ref.content,
          date: ref.created_at,
          source: 'Manual Entry',
          status: ref.response ? 'asked' : 'pending',
          response: ref.response,
          clientName: ref.appointments?.clients?.name
        });
      }
      const extractions = ref.ai_extractions || [];
      extractions.forEach((ext, idx: number) => {
        if (ext.type === 'question') {
          questions.push({
            id: `ai-${ref.id}-${idx}`,
            reflectionId: ref.id,
            content: ext.content,
            date: ref.created_at,
            source: 'AI Extracted',
            status: ext.status || 'pending',
            response: ext.response,
            clientName: ref.appointments?.clients?.name,
            extractionIndex: idx
          });
        }
      });
    });
    return questions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [reflections]);

  const pendingQuestions = useMemo(() => meetupQuestions.filter(q => q.status === 'pending'), [meetupQuestions]);

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from('practitioner_reflections')
        .insert({
          user_id: user.id,
          content: content.trim(),
          category,
          appointment_id: selectedAppointmentId === "none" ? null : selectedAppointmentId
        })
        .select()
        .single();

      if (error) throw error;

      showSuccess("Journal entry saved. Analysing for insights...");
      setContent("");
      if (data) handleAnalyze(data);
      fetchData();
    } catch (err) {
      showError(errorMessage(err, "Failed to save journal entry."));
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyze = async (reflection: JournalReflection) => {
    setAnalyzingIds(prev => new Set(prev).add(reflection.id));
    try {
      const { data, error } = await supabase.functions.invoke('analyze-reflections', {
        body: { content: reflection.content }
      });

      if (error) throw error;

      if (data?.extractions && data.extractions.length > 0) {
        await supabase
          .from('practitioner_reflections')
          .update({ ai_extractions: data.extractions })
          .eq('id', reflection.id);
        
        fetchData();
        return data.extractions.length;
      }
      return 0;
    } catch (err) {
      console.error(err);
      return 0;
    } finally {
      setAnalyzingIds(prev => {
        const next = new Set(prev);
        next.delete(reflection.id);
        return next;
      });
    }
  };

  const handleScanAll = async () => {
    const unanalyzed = reflections.filter(r => !r.ai_extractions || r.ai_extractions.length === 0);
    if (unanalyzed.length === 0) {
      showSuccess("All entries have already been analysed.");
      return;
    }

    setIsScanning(true);
    let totalExtracted = 0;
    try {
      for (const ref of unanalyzed) {
        const count = await handleAnalyze(ref);
        totalExtracted += count;
      }
      showSuccess(`Scan complete! Extracted ${totalExtracted} new insights across ${unanalyzed.length} entries.`);
    } catch {
      showError("Failed to complete full scan.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleAddToBacklog = async (reflectionId: string, item: JournalExtraction, index: number) => {
    setAddingToBacklog(`${reflectionId}-${index}`);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const dbType = item.type === 'belief' ? 'belief' : (item.type === 'alignment' || item.type === 'goal' ? 'alignment' : 'shifting');

      const { error } = await supabase
        .from('identity_backlog')
        .insert({
          user_id: user.id,
          content: item.content,
          type: dbType, 
          status: 'pending',
          reflection_id: reflectionId
        });

      if (error) throw error;

      const reflection = reflections.find(r => r.id === reflectionId);
      if (reflection) {
        const newExtractions = [...(reflection.ai_extractions ?? [])];
        newExtractions[index].status = 'added';
        
        await supabase
          .from('practitioner_reflections')
          .update({ ai_extractions: newExtractions })
          .eq('id', reflectionId);
      }

      fetchData();
    } catch (err) {
      showError(errorMessage(err, "Failed to add to backlog."));
    } finally {
      setAddingToBacklog(null);
    }
  };

  const handleAddAllToBacklog = async (reflectionId?: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setIsAddingAll(true);
    try {
      let totalAdded = 0;
      const targetReflections = reflectionId 
        ? reflections.filter(r => r.id === reflectionId)
        : reflections;

      for (const ref of targetReflections) {
        if (!ref.ai_extractions) continue;

        const itemsToAdd = ref.ai_extractions.filter((item) =>
          item.type !== 'question' && item.status !== 'added'
        );

        if (itemsToAdd.length === 0) continue;

        const inserts = itemsToAdd.map((item) => ({
          user_id: user.id,
          content: item.content,
          type: item.type === 'belief' ? 'belief' : (item.type === 'alignment' || item.type === 'goal' ? 'alignment' : 'shifting'),
          status: 'pending',
          reflection_id: ref.id
        }));

        const { error } = await supabase.from('identity_backlog').insert(inserts);
        if (error) throw error;

        const newExtractions = ref.ai_extractions.map((item) => {
          if (item.type !== 'question' && item.status !== 'added') {
            return { ...item, status: 'added' };
          }
          return item;
        });

        await supabase
          .from('practitioner_reflections')
          .update({ ai_extractions: newExtractions })
          .eq('id', ref.id);
        
        totalAdded += itemsToAdd.length;
      }

      if (totalAdded > 0) {
        showSuccess(`Added ${totalAdded} items to Identity Backlog.`);
        fetchData();
      } else {
        showSuccess("No new items to add.");
      }
    } catch (err) {
      showError(errorMessage(err, "Failed to add items to backlog."));
    } finally {
      setIsAddingAll(false);
    }
  };

  const handleSaveResponse = async (question: MeetupQuestion) => {
    if (!tempResponse.trim()) return;
    try {
      if (question.id.startsWith('manual-')) {
        const { error } = await supabase.from('practitioner_reflections').update({ response: tempResponse.trim() }).eq('id', question.reflectionId);
        if (error) throw error;
      } else {
        const reflection = reflections.find(r => r.id === question.reflectionId);
        if (reflection) {
          const newExtractions = [...(reflection.ai_extractions ?? [])];
          const extractionIndex = question.extractionIndex ?? 0;
          newExtractions[extractionIndex].status = 'asked';
          newExtractions[extractionIndex].response = tempResponse.trim();
          const { error } = await supabase.from('practitioner_reflections').update({ ai_extractions: newExtractions }).eq('id', reflection.id);
          if (error) throw error;
        }
      }
      showSuccess("Response logged.");
      setRespondingToId(null);
      setTempResponse("");
      fetchData();
    } catch {
      showError("Failed to save response.");
    }
  };

  const executeDeleteEntry = async (id: string) => {
    try {
      await supabase.from('practitioner_reflections').delete().eq('id', id);
      fetchData();
      showSuccess("Entry removed.");
    } catch {
      showError("Failed to delete.");
    }
  };

  const executeDeleteQuestion = async (question: MeetupQuestion) => {
    try {
      if (question.id.startsWith('manual-')) {
        await supabase.from('practitioner_reflections').delete().eq('id', question.reflectionId);
      } else {
        const reflection = reflections.find(r => r.id === question.reflectionId);
        if (reflection) {
          const newExtractions = [...(reflection.ai_extractions ?? [])];
          newExtractions.splice(question.extractionIndex ?? 0, 1);
          const { error } = await supabase
            .from('practitioner_reflections')
            .update({ ai_extractions: newExtractions })
            .eq('id', reflection.id);
          if (error) throw error;
        }
      }
      showSuccess("Question removed.");
      fetchData();
    } catch {
      showError("Failed to delete question.");
    }
  };

  const getToolRecommendation = (type: string) => {
    switch (type) {
      case 'belief': return { label: 'Limiting beliefs', icon: ShieldAlert, color: 'text-destructive', bg: 'bg-muted' };
      case 'shifting': return { label: 'Identity shifting', icon: Fingerprint, color: 'text-primary-strong', bg: 'bg-muted' };
      case 'alignment': return { label: 'Identity alignment', icon: Target, color: 'text-primary-strong', bg: 'bg-muted' };
      case 'felt_sense': return { label: 'Somatic tracking', icon: Wind, color: 'text-primary-strong', bg: 'bg-muted' };
      default: return null;
    }
  };

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-10 animate-in fade-in duration-700">
        <PageHeader 
          title="Journal"
          subtitle="Private reflections and session-linked insights for clinical growth."
          icon={MessageSquare}

          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-9 gap-1.5 rounded-lg text-[12px]">
                <ArrowLeft size={14} /> Back
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleScanAll}
                disabled={isScanning || reflections.length === 0}
                className="h-9 rounded-lg px-3 text-[12px] font-medium"
              >
                {isScanning ? <Loader2 className="mr-1.5 animate-spin" size={14} /> : <Wand2 size={14} className="mr-1.5" />}
                Scan all
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => handleAddAllToBacklog()}
                disabled={isAddingAll || reflections.length === 0}
                className="h-9 rounded-lg px-3 text-[12px] font-medium"
              >
                {isAddingAll ? <Loader2 className="mr-1.5 animate-spin" size={14} /> : <Layers size={14} className="mr-1.5" />}
                Add all to backlog
              </Button>
            </div>
          }
        />

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/40 py-20">
            <Loader2 className="animate-spin text-muted-foreground" size={22} />
            <p className="text-[13px] text-muted-foreground">Loading journal…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/40 px-6 py-20 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <RotateCcw size={18} />
            </div>
            <p className="text-[13px] font-semibold text-foreground">Failed to load journal</p>
            <p className="max-w-md text-[13px] text-muted-foreground">{error}</p>
            <Button onClick={fetchData} variant="outline" size="sm" className="h-9 rounded-lg text-[12px] font-medium">
              <RotateCcw size={14} className="mr-1.5" /> Retry
            </Button>
          </div>
        ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-6 grid h-9 w-full grid-cols-2 rounded-lg bg-muted/60 p-1 sm:inline-grid sm:w-auto">
            <TabsTrigger value="log" className="flex h-7 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs">
              <BookOpen size={13} /> Journal log
            </TabsTrigger>
            <TabsTrigger value="meetup" className="flex h-7 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs">
              <GraduationCap size={13} /> Meetup questions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="log" className="mt-0 space-y-5">
            <Card className="rounded-xl border border-border bg-card">
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setCategory(cat.id)}
                        className={cn(
                          "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
                          category === cat.id 
                            ? "border-primary/30 bg-primary/10 text-primary-strong" 
                            : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <cat.icon size={13} />
                        {cat.id}
                      </button>
                    ))}
                  </div>

                  <div className="w-full md:w-56">
                    <Select 
                      value={selectedAppointmentId || "none"} 
                      onValueChange={(v) => setSelectedAppointmentId(v === "none" ? null : v)}
                    >
                      <SelectTrigger className="h-9 rounded-lg border-border bg-background text-[12px] font-medium">
                        <div className="flex items-center gap-2">
                          <LinkIcon size={13} className="text-muted-foreground" />
                          <SelectValue placeholder="Link to session" />
                        </div>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-border p-1.5 shadow-lg">
                        <SelectItem value="none" className="rounded-lg text-[13px]">Private (no session)</SelectItem>
                        {appointments.map(app => (
                          <SelectItem key={app.id} value={app.id} className="rounded-lg text-[13px]">
                            {app.clients?.name} ({format(new Date(app.date), "MMM d")})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Textarea 
                  placeholder="Write your thoughts here. AI will automatically extract beliefs, identities, and goals for Identity Work..."
                  className="min-h-[160px] resize-none rounded-lg border border-border bg-background p-3.5 text-[15px] leading-relaxed focus-visible:ring-[3px] focus-visible:ring-ring/25"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />

                <div className="flex justify-end">
                  <Button 
                    onClick={handleSave} 
                    disabled={saving || !content.trim()}
                    className="h-9 rounded-lg px-4 text-[12px] font-medium"
                  >
                    {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save size={15} className="mr-1.5" />}
                    Save & analyze
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4">
              {reflections.length === 0 ? (
                <EmptyState icon={BookOpen} title="No journal entries" description="Start writing to capture your thoughts and reflections." />
              ) : reflections.map((ref) => {
                const catInfo = CATEGORIES.find(c => c.id === ref.category) || CATEGORIES[0];
                const extractions = ref.ai_extractions || [];
                const isAnalyzing = analyzingIds.has(ref.id);
                const pendingExtractions = extractions.filter((e) => e.type !== 'question' && e.status !== 'added');

                return (
                  <Card key={ref.id} className="overflow-hidden rounded-xl border border-border bg-card">
                    <CardContent className="space-y-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", catInfo.bg, catInfo.color)}>
                            <catInfo.icon size={15} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[12px] font-medium text-muted-foreground">
                                {ref.category}
                              </span>
                              {ref.appointments ? (
                                <Link to={`/appointments/${ref.appointments.id}`}>
                                  <Badge className="flex items-center gap-1 rounded-full border-none bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary-strong shadow-none hover:bg-primary/15">
                                    <Zap size={10} className="fill-current" />
                                    Session: {ref.appointments.clients?.name}
                                  </Badge>
                                </Link>
                              ) : (
                                <Badge className="rounded-full border-none bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-none">
                                  Private entry
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                              <Calendar size={11} /> {format(new Date(ref.created_at), "MMMM d, yyyy")}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isAnalyzing ? (
                            <div className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                              <Loader2 size={12} className="animate-spin" /> Analyzing…
                            </div>
                          ) : (
                            extractions.length === 0 && (
                              <Button variant="ghost" size="sm" onClick={() => handleAnalyze(ref)} className="h-8 rounded-lg px-2.5 text-[12px] font-medium text-primary-strong">
                                <Wand2 size={13} className="mr-1.5" /> Extract insights
                              </Button>
                            )
                          )}
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground opacity-60 transition-opacity hover:text-destructive hover:opacity-100" onClick={() => setConfirmAction({callback: () => executeDeleteEntry(ref.id), title: "Delete entry", description: "Delete this entry?"})} aria-label="Delete entry" title="Delete entry" >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </div>
                      
                      <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">{ref.content}</p>

                      {extractions.length > 0 && (
                        <div className="space-y-3 border-t border-border pt-4">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <Sparkles size={13} className="text-muted-foreground" />
                              <p className="text-[12px] font-medium text-muted-foreground">Extracted insights</p>
                            </div>
                            {pendingExtractions.length > 1 && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => handleAddAllToBacklog(ref.id)}
                                disabled={addingToBacklog === `all-${ref.id}`}
                                className="h-7 rounded-lg px-2.5 text-[11px] font-medium"
                              >
                                {addingToBacklog === `all-${ref.id}` ? <Loader2 size={11} className="mr-1.5 animate-spin" /> : <Layers size={11} className="mr-1.5" />}
                                Add all to backlog
                              </Button>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {extractions.map((item, i: number) => {
                              const tool = getToolRecommendation(item.type);
                              const isAddingThis = addingToBacklog === `${ref.id}-${i}`;

                              return (
                                <div key={i} className="flex items-start justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2.5">
                                  <div className="flex min-w-0 items-start gap-2.5">
                                    <div className={cn(
                                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                                      item.type === 'question' ? "bg-primary/10 text-primary-strong" :
                                      item.type === 'belief' ? "bg-destructive/10 text-destructive" : 
                                      item.type === 'alignment' ? "bg-muted text-primary-strong" : 
                                      item.type === 'felt_sense' ? "bg-muted text-primary-strong" : "bg-muted text-muted-foreground"
                                    )}>
                                      {item.type === 'question' ? <HelpCircle size={14} /> : 
                                       item.type === 'belief' ? <ShieldAlert size={14} /> : 
                                       item.type === 'alignment' ? <Target size={14} /> : 
                                       item.type === 'felt_sense' ? <Wind size={14} /> : <Fingerprint size={14} />}
                                    </div>
                                    <div className="min-w-0">
                                      <p className={cn(
                                        "break-words text-[13px] leading-snug",
                                        item.status === 'added' ? "text-muted-foreground line-through" : "text-foreground"
                                      )}>
                                        {item.content}
                                      </p>
                                      {tool && item.status !== 'added' && (
                                        <p className={cn("mt-0.5 text-[11px] font-medium", tool.color)}>
                                          For {tool.label}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  {item.type !== 'question' && item.status !== 'added' && (
                                    <Button 
                                      variant="ghost" 
                                      size="sm" 
                                      onClick={() => handleAddToBacklog(ref.id, item, i)}
                                      disabled={isAddingThis}
                                      className="h-7 shrink-0 rounded-lg px-2 text-[11px] font-medium text-primary-strong"
                                    >
                                      {isAddingThis ? <Loader2 size={11} className="mr-1 animate-spin" /> : <PlusCircle size={13} className="mr-1" />}
                                      Add to backlog
                                    </Button>
                                  )}
                                  {item.status === 'added' && (
                                    <Badge className="flex shrink-0 items-center gap-1 rounded-full border-none bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary-strong shadow-none">
                                      <CheckCircle2 size={10} /> Added
                                    </Badge>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="meetup" className="mt-0 space-y-4">
            <div className="grid grid-cols-1 gap-4">
              {pendingQuestions.map((q) => (
                <Card key={q.id} className="overflow-hidden rounded-xl border border-border bg-card">
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
                          <HelpCircle size={17} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className="rounded-full border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              {q.source}
                            </Badge>
                            {q.clientName && (
                              <Badge className="rounded-full border-none bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground shadow-none">
                                Client: {q.clientName}
                              </Badge>
                            )}
                          </div>
                          <p className="break-words text-[15px] leading-relaxed text-foreground">
                            {q.content}
                          </p>
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Logged {format(new Date(q.date), "MMM d, yyyy")}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex shrink-0 items-center gap-1">
                        <Button 
                          variant="ghost"
                          size="icon"
                          onClick={() => setConfirmAction({callback: () => executeDeleteQuestion(q), title: "Delete question", description: "Delete this question?"})}
                          className="h-8 w-8 rounded-lg text-muted-foreground opacity-60 transition-opacity hover:text-destructive hover:opacity-100"
                          aria-label="Delete question"
                          title="Delete question"
                        >
                          <Trash2 size={15} />
                        </Button>
                        <Button 
                          onClick={() => {
                            setRespondingToId(q.id);
                            setTempResponse("");
                          }}
                          className="h-9 rounded-lg px-3.5 text-[12px] font-medium"
                        >
                          <MessageCircle size={13} className="mr-1.5" /> Add response
                        </Button>
                      </div>
                    </div>

                    {respondingToId === q.id && (
                      <div className="space-y-3 border-t border-border pt-4 animate-in slide-in-from-top-2 duration-300">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-medium text-muted-foreground">Teacher’s response</Label>
                          <Textarea 
                            placeholder="Type the answer or insight from the teacher here..."
                            className="min-h-[110px] resize-none rounded-lg border border-border bg-background p-3 text-[13px] leading-relaxed focus-visible:ring-[3px] focus-visible:ring-ring/25"
                            value={tempResponse}
                            onChange={(e) => setTempResponse(e.target.value)}
                            autoFocus
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" onClick={() => setRespondingToId(null)} className="h-9 rounded-lg px-3 text-[12px] font-medium text-muted-foreground">Cancel</Button>
                          <Button 
                            onClick={() => handleSaveResponse(q)}
                            disabled={!tempResponse.trim()}
                            className="h-9 rounded-lg px-3.5 text-[12px] font-medium"
                          >
                            Save & archive
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}

              {pendingQuestions.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                    <CheckCircle2 size={20} className="text-primary-strong" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-foreground">All questions answered</h3>
                  <p className="mt-1 text-[13px] text-muted-foreground">You’re fully prepped for your next meetup.</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
        )}
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
        title={confirmAction?.title ?? ""}
        description={confirmAction?.description}
        onConfirm={() => {
          confirmAction?.callback();
          setConfirmAction(null);
        }}
      />
    </AppLayout>
  );
};

export default JournalPage;