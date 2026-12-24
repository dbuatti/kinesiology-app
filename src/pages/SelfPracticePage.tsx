import { PageHeader } from "@/components/shared/PageHeader";

import { useState, useEffect, type MouseEvent } from "react";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Heart,
  Activity,
  FlaskConical,
  Brain,
  Plus,
  TrendingUp,
  ArrowRight,
  Zap,
  Info,
  History,
  Sparkles,
  CheckCircle2,
  Target,
  Move,
  LayoutDashboard,
  Trash2,
  Loader2,
} from "lucide-react";
import { format, isToday, startOfToday, differenceInDays } from "date-fns";
import { Link, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { getSelfClient, SELF_SESSION_BILLING } from "@/lib/selfPractice";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from 'recharts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ClientProgressTab from "@/components/crm/ClientProgressTab";
import AppLayout from "@/components/crm/AppLayout";
import { PageLoader } from "@/components/shared/PageLoader";
import HeartWallTool from "@/components/crm/HeartWallTool";
import { fetchCranialChallengeLogs, type CranialDailyLogRow } from "@/lib/cranial-challenge";
import {
  fetchCranialChallengeStates,
  type CranialChallengeStateRow,
} from "@/lib/cranial-corrections";

export function SelfPracticeTool({ nested = false }: { nested?: boolean } = {}) {
 const [searchParams, setSearchParams] = useSearchParams();
  const [internalTab, setInternalTab] = useState("overview");
  const activeTab = nested ? internalTab : (searchParams.get("tab") || "overview");
  const [heartWallOpen, setHeartWallOpen] = useState(false);
  
  const [selfClient, setSelfClient] = useState<any>(null);
 const [sessions, setSessions] = useState<any[]>([]);
 const [cranialLogs, setCranialLogs] = useState<CranialDailyLogRow[]>([]);
 const [cranialStates, setCranialStates] = useState<Record<string, CranialChallengeStateRow>>({});
 const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

 const fetchSelfData = async () => {
 try {
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return;

 // 1. Resolve the one canonical self record (the practitioner is also a client)
 let client = await getSelfClient();

 if (!client) {
 const { data: newClient, error: createError } = await supabase
 .from('clients')
 .insert({
 user_id: user.id,
 name: "Daniele Buatti",
 is_practitioner: true,
 email: user.email,
 pronouns: "Practitioner",
 standard_rate: 0
 })
 .select()
 .single();

 if (createError) throw createError;
 client = newClient;
 }

 setSelfClient(client);

 // 2. Fetch self-sessions
 const { data: appData, error: appError } = await supabase
 .from('appointments')
 .select('*')
 .eq('client_id', client.id)
 .order('date', { ascending: false });

 if (appError) throw appError;
 setSessions(appData || []);

 // 3. Fetch 21-day challenge daily logs so self-practice progress includes them
 try {
   const [logRows, stateRows] = await Promise.all([
     fetchCranialChallengeLogs(user.id),
     fetchCranialChallengeStates(user.id),
   ]);
   setCranialLogs(logRows);
   setCranialStates(stateRows);
 } catch (cranialErr) {
   console.error("Error fetching cranial challenge data:", cranialErr);
 }

 } catch (err) {
 console.error("Error fetching self-practice data:", err);
 showError("Failed to load your personal practice zone.");
 } finally {
 setLoading(false);
 }
 };

 const handleNewSelfSession = async (goal?: string) => {
 if (!selfClient) return;
 setCreating(true);
 try {
 const { data: { user } } = await supabase.auth.getUser();
 const now = new Date();
 
 const { data, error } = await supabase
 .from('appointments')
 .insert({
 user_id: user!.id,
 client_id: selfClient.id,
 name: `Self Practice - ${format(now, "MMM d, yyyy")}`,
 date: now.toISOString(),
 status: "Scheduled",
 goal: goal || "Personal health monitoring & protocol practice",
 ...SELF_SESSION_BILLING
 })
 .select()
 .single();

 if (error) throw error;
 showSuccess("New self-practice session created!");
 window.location.href = `/appointments/${data.id}`;
 } catch (err: any) {
 showError(err.message || "Failed to create session");
 } finally {
 setCreating(false);
 }
 };

  const handleDeleteClick = (e: MouseEvent, id: string) => {
  e.preventDefault();
  e.stopPropagation();
  setDeleteTarget(id);
  };

  const executeDelete = async () => {
  if (!deleteTarget) return;
  try {
  const { error } = await supabase
  .from('appointments')
  .delete()
  .eq('id', deleteTarget);

  if (error) throw error;
  showSuccess("Self-practice session deleted.");
  setDeleteTarget(null);
  fetchSelfData();
  } catch (err: any) {
  showError(err.message || "Failed to delete session.");
  setDeleteTarget(null);
  }
  };

 useEffect(() => {
 fetchSelfData();
 }, []);

 // Calculate Streak
 const calculateStreak = () => {
 if (sessions.length === 0) return 0;
 
 const uniqueDates = Array.from(new Set(sessions.map(s => format(new Date(s.date), 'yyyy-MM-dd'))))
 .map(d => new Date(d))
 .sort((a, b) => b.getTime() - a.getTime());

 if (uniqueDates.length === 0) return 0;
 
 let streak = 0;
 let checkDate = startOfToday();
 
 if (differenceInDays(checkDate, uniqueDates[0]) > 1) return 0;

 for (let i = 0; i < uniqueDates.length; i++) {
 if (i === 0 && differenceInDays(checkDate, uniqueDates[i]) <= 1) {
 streak++;
 checkDate = uniqueDates[i];
 } else if (differenceInDays(checkDate, uniqueDates[i]) === 1) {
 streak++;
 checkDate = uniqueDates[i];
 } else {
 break;
 }
 }
 return streak;
 };

 if (loading) return (
 <div className="flex min-h-screen items-center justify-center">
 <PageLoader label="Loading practice..." />
 </div>
 );

 const boltTrendData = [...sessions]
 .filter(s => s.bolt_score)
 .reverse()
 .map(s => ({
 date: format(new Date(s.date), "MMM d"),
 score: s.bolt_score
 }));

 const lastBolt = sessions.find(s => s.bolt_score)?.bolt_score || null;
 const lastCoh = sessions.find(s => s.coherence_score)?.coherence_score || null;
 const streak = calculateStreak();

 const protocols = [
 { name: "BOLT Test", icon: FlaskConical, goal: "Practice BOLT timing and recovery breathing" },
 { name: "Coherence", icon: Activity, goal: "Practice heart-brain synchronization" },
 { name: "Neuro Drills", icon: Brain, goal: "Practice Fakuda and Rhombergs assessments" },
 { name: "Cogs/ROM", icon: Move, goal: "Practice 3-plane mobility assessment" },
 { name: "Heart Wall", icon: Heart, goal: "Heart Wall Procedure", isHeartWall: true },
 ];

 return (
  <>
  <div className={cn("space-y-6", nested && "p-5 sm:p-6 lg:p-8")}>

  <PageHeader
  icon={Heart}
  title="Self Practice"
  subtitle="Your private space for personal health tracking and protocol practice."
  actions={
  <>
  <div className="hidden sm:flex flex-col items-end mr-1">
  <p className="text-[11px] font-medium text-muted-foreground">Practice streak</p>
  <p className="text-[18px] font-semibold tabular-nums text-primary flex items-center gap-1">
  <Zap size={15} className="fill-current" /> {streak} days
  </p>
  </div>
  <Button
  onClick={() => handleNewSelfSession()}
  disabled={creating}
  className="h-9 gap-1.5 rounded-lg px-3.5 text-[12px] font-medium"
  >
  {creating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus size={16} className="mr-1.5" />}
  Start self-session
  </Button>
  </>
  }
  />

  <Tabs value={activeTab} onValueChange={(v) => (nested ? setInternalTab(v) : setSearchParams({ tab: v }))} className="w-full">
  <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 h-9 bg-muted/60 p-1 rounded-lg mb-6">
  <TabsTrigger value="overview" className="flex items-center gap-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg h-7 px-3 font-semibold text-[12px]">
  <LayoutDashboard size={13} /> Practice dashboard
  </TabsTrigger>
  <TabsTrigger value="progress" className="flex items-center gap-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg h-7 px-3 font-semibold text-[12px]">
  <TrendingUp size={13} /> Progress & protocols
  </TabsTrigger>
  </TabsList>

  <TabsContent value="overview" className="space-y-6">
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
  <Card className="lg:col-span-2 rounded-xl border border-border bg-card overflow-hidden">
  <CardHeader className="border-b border-border bg-muted/30 p-4">
  <div className="flex items-center justify-between gap-3">
  <div>
  <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
  <TrendingUp size={16} className="text-primary" /> Personal health trends
  </CardTitle>
  <CardDescription className="text-[13px]">Your BOLT score progress over time</CardDescription>
  </div>
  <div className="flex gap-3">
  <div className="text-right">
  <p className="text-[11px] font-medium text-muted-foreground">Latest BOLT</p>
  <p className={cn("text-[18px] font-semibold tabular-nums", lastBolt && lastBolt >= 25 ? "text-primary-strong" : "text-muted-foreground")}>
  {lastBolt ? `${lastBolt}s` : 'N/A'}
  </p>
  </div>
  <div className="text-right border-l border-border pl-3">
  <p className="text-[11px] font-medium text-muted-foreground">Latest Coh</p>
  <p className="text-[18px] font-semibold tabular-nums text-primary-strong">
  {lastCoh ? lastCoh.toFixed(2) : 'N/A'}
  </p>
  </div>
  </div>
  </div>
  </CardHeader>
  <CardContent className="p-4">
  {boltTrendData.length > 1 ? (
  <div className="h-[280px] w-full">
  <ResponsiveContainer width="100%" height="100%">
  <AreaChart data={boltTrendData}>
  <defs>
  <linearGradient id="colorBolt" x1="0" y1="0" x2="0" y2="1">
  <stop offset="5%" stopColor="hsl(var(--chart-primary))" stopOpacity={0.12}/>
  <stop offset="95%" stopColor="hsl(var(--chart-primary))" stopOpacity={0}/>
  </linearGradient>
  </defs>
  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: 'hsl(var(--muted-foreground))'}} />
  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: 'hsl(var(--muted-foreground))'}} />
  <ChartTooltip contentStyle={{borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))'}} />
  <Area type="monotone" dataKey="score" stroke="hsl(var(--chart-primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorBolt)" />
  </AreaChart>
  </ResponsiveContainer>
  </div>
  ) : (
  <div className="h-[280px] flex flex-col items-center justify-center text-center bg-muted/30 rounded-lg border border-dashed border-border">
  <Activity size={32} className="text-muted-foreground/60 mb-3" />
  <p className="text-[13px] font-medium text-muted-foreground">Not enough data to show trends yet</p>
  <p className="text-[11px] text-muted-foreground/70 mt-1">Complete at least 2 self-sessions with BOLT scores.</p>
  </div>
  )}
  </CardContent>
  </Card>

  <div className="space-y-5">
  <Card className="rounded-xl border border-primary/15 bg-primary/5">
  <CardHeader className="p-4 pb-2">
  <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground">
  <Target size={16} className="text-primary-strong" /> Protocol mastery
  </CardTitle>
  <CardDescription className="text-[13px]">Quick start specific practice goals</CardDescription>
  </CardHeader>
  <CardContent className="space-y-2 p-4 pt-2">
   {protocols.map((p) => (
   <button
   key={p.name}
   onClick={() => (p as any).isHeartWall ? setHeartWallOpen(true) : handleNewSelfSession(p.goal)}
  className="w-full flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/30 group"
  >
  <div className="flex items-center gap-3">
  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary-strong">
  <p.icon size={16} />
  </div>
  <div className="text-left">
  <p className="text-[13px] font-medium text-foreground">{p.name}</p>
  <p className="text-[11px] text-muted-foreground">Practice drill</p>
  </div>
  </div>
  <ArrowRight size={15} className="text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-foreground" />
  </button>
  ))}
  </CardContent>
  </Card>

  <Card className="rounded-xl border border-border bg-card">
  <CardHeader className="p-4 pb-2">
  <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
  <Info size={16} className="text-primary" /> Practice tips
  </CardTitle>
  </CardHeader>
  <CardContent className="space-y-3 p-4 pt-2">
  <div className="flex gap-2.5">
  <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
  <CheckCircle2 size={12} className="text-primary-strong" />
  </div>
  <p className="text-[13px] text-muted-foreground leading-relaxed">
  Use the <strong className="font-medium text-foreground">Session Timer</strong> to pace your practice. Aim for 20 mins of focused drill work.
  </p>
  </div>
  <div className="flex gap-2.5">
  <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
  <CheckCircle2 size={12} className="text-primary-strong" />
  </div>
  <p className="text-[13px] text-muted-foreground leading-relaxed">
  Self-sessions count towards your <strong className="font-medium text-foreground">Procedure Tracker</strong> progress.
  </p>
  </div>
  </CardContent>
  </Card>
  </div>
  </div>

  <div className="space-y-3">
  <div className="flex items-center justify-between px-1">
  <h2 className="font-serif text-[18px] font-medium tracking-[-0.01em] text-foreground flex items-center gap-2">
  <History size={18} className="text-primary" /> Self-session history
  </h2>
  <Badge variant="secondary" className="bg-muted text-muted-foreground font-medium text-[11px] tabular-nums">
  {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
  </Badge>
  </div>

  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
  {sessions.map(session => (
  <Link key={session.id} to={`/appointments/${session.id}`}>
  <Card className="transition-colors border-border bg-card group rounded-xl overflow-hidden cursor-pointer h-full hover:border-primary/30">
  <CardContent className="p-4 space-y-3">
  <div className="flex items-start justify-between gap-2">
  <div className="min-w-0 space-y-1">
  <p className="text-[11px] font-medium text-muted-foreground">
  {isToday(new Date(session.date)) ? "Today" : format(new Date(session.date), "EEEE, MMM d")}
  </p>
  <h3 className="font-semibold text-[15px] leading-snug tracking-tight text-foreground group-hover:text-primary-strong transition-colors break-words">
  {session.name || "Self Practice Session"}
  </h3>
  </div>
  <div className="flex items-center gap-1 shrink-0">
  <Button 
  variant="ghost" 
  size="icon" 
  className="h-8 w-8 rounded-lg text-muted-foreground opacity-60 hover:text-destructive hover:opacity-100 transition-opacity"
   onClick={(e: MouseEvent) => handleDeleteClick(e, session.id)}
  
  aria-label="Delete entry"
  title="Delete entry"
>
  <Trash2 size={15} />
  </Button>
  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:text-primary-strong transition-colors">
  <ArrowRight size={16} />
  </div>
  </div>
  </div>

  <div className="flex flex-wrap gap-1.5">
  {session.bolt_score && (
  <Badge className="bg-primary/10 text-primary-strong border-none text-[11px] font-medium">
  BOLT: {session.bolt_score}s
  </Badge>
  )}
  {session.coherence_score && (
  <Badge className="bg-primary/10 text-primary-strong border-none text-[11px] font-medium">
  COH: {session.coherence_score.toFixed(2)}
  </Badge>
  )}
  <Badge variant="outline" className="text-[11px] font-medium border-border text-muted-foreground">
  {session.status}
  </Badge>
  </div>

  {session.goal && (
  <p className="text-[13px] text-muted-foreground line-clamp-2 italic">
  "{session.goal}"
  </p>
  )}
  </CardContent>
  </Card>
  </Link>
  ))}

  {sessions.length === 0 && (
  <div className="col-span-full text-center py-14 bg-card rounded-xl border border-dashed border-border">
  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-3">
  <Heart className="text-primary-strong" size={20} />
  </div>
  <h3 className="text-foreground font-semibold text-[15px]">No self-sessions yet</h3>
  <p className="text-muted-foreground text-[13px] mt-1 max-w-xs mx-auto">Start your first self-monitoring session to track your personal health and practice protocols.</p>
  <Button 
  variant="outline"
  className="mt-4 h-9 rounded-lg text-[12px] font-medium"
  onClick={() => handleNewSelfSession()}
  >
  Start first self-session
  </Button>
  </div>
  )}
  </div>
  </div>
  </TabsContent>

 <TabsContent value="progress">
 <ClientProgressTab 
 client={selfClient} 
 appointments={sessions} 
 cranialLogs={cranialLogs}
 cranialStates={cranialStates}
 onRefresh={fetchSelfData}
 />
 </TabsContent>
 </Tabs>
  </div>

  <ConfirmDialog
    open={deleteTarget !== null}
    onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
    title="Delete Session"
    description="Are you sure you want to delete this self-practice session?"
    onConfirm={executeDelete}
  />

  {selfClient && (
    <HeartWallTool
      open={heartWallOpen}
      onOpenChange={setHeartWallOpen}
      clientId={selfClient.id}
    />
  )}
 </>
 );
};

const SelfPracticePage = () => (
 <AppLayout>
  <SelfPracticeTool />
 </AppLayout>
);

export default SelfPracticePage;