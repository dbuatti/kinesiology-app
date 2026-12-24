import { CountUp } from "@/hooks/use-count-up";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  TrendingUp,
  Loader2,
  Activity,
  Zap,
  Trophy,
  Sparkles,
  Search,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Lightbulb,
  ArrowRight,
  CheckCircle2,
  Brain,
  Heart,
  Shield,
  Dumbbell,
  Wind,
  ArrowLeft,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { fetchMasteryStats, MasteryStat, MasteryCategory } from "@/utils/mastery-stats";
import { setWeeklyFocus } from "@/utils/weekly-focus";
import MasteryItemCard from "@/components/crm/MasteryItemCard";

import AppLayout from "@/components/crm/AppLayout";
import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/shared/PageHeader";

// Assessment Components
import { CranialNerveAssessment } from "@/components/crm/CranialNerveAssessment";
import { PrimitiveReflexAssessment } from "@/components/crm/PrimitiveReflexAssessment";
import { BrainZoneAssessment } from "@/components/crm/BrainZoneAssessment";
import { MuscleAssessment } from "@/components/crm/MuscleAssessment";
import EmotionsProtocolReference from "@/components/crm/EmotionsProtocolReference";
import MechanoreceptiveAssessment from "@/components/crm/MechanoreceptiveAssessment";
import HeartWallProtocol from "@/components/crm/HeartWallProtocol";
import TraumaClearingProtocol from "@/components/crm/TraumaClearingProtocol";

// Modal Components
import MuscleInfoModal from "@/components/crm/MuscleInfoModal";
import PrimitiveReflexModal from "@/components/crm/PrimitiveReflexModal";
import BrainReflexModal from "@/components/crm/BrainReflexModal";

// Data for Modals
import { BRAIN_REFLEX_POINTS } from "@/data/brain-reflex-data";
import { PRIMITIVE_REFLEXES } from "@/data/primitive-reflex-data";
import { clickableProps } from "@/lib/a11y";

const SANDBOX_ID = "00000000-0000-0000-0000-000000000000";

export function ProceduresTool() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<MasteryStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<MasteryCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<'most' | 'least' | 'dysfunction'>('most');
  const [activeTab, setActiveTab] = useState("mastery");
  const [protocolTab, setProtocolTab] = useState("cranial-nerves");

  // Modal States
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedReflex, setSelectedReflex] = useState<any | null>(null);
  const [selectedBrainPoint, setSelectedBrainPoint] = useState<any | null>(null);
  const [customImages, setCustomImages] = useState<Record<string, any>>({});

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await fetchMasteryStats();
      setStats(data);
    } catch (err) {
      console.error("Failed to load mastery stats", err);
      showError("Failed to load mastery statistics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
    fetchCustomizations();
  }, []);

  const fetchCustomizations = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('brain_reflex_customizations')
        .select('reflex_id, image_url, secondary_image_url, tertiary_image_url')
        .eq('user_id', user.id);
      
      const mapping: Record<string, any> = {};
      data?.forEach(item => { 
        const timestamp = Date.now();
        mapping[item.reflex_id] = {
          primaryUrl: item.image_url ? `${item.image_url}?t=${timestamp}` : null,
          secondaryUrl: item.secondary_image_url ? `${item.secondary_image_url}?t=${timestamp}` : null,
          tertiaryUrl: item.tertiary_image_url ? `${item.tertiary_image_url}?t=${timestamp}` : null
        };
      });
      setCustomImages(mapping);
    } catch (err) {
      console.error("Failed to fetch customizations:", err);
    }
  };

  const filteredStats = useMemo(() => {
    return stats
      .filter(s => {
        const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase());
        const matchesCat = activeCategory === 'All' || s.category === activeCategory;
        return matchesSearch && matchesCat;
      })
      .sort((a, b) => {
        if (sortBy === 'most') return b.count - a.count;
        if (sortBy === 'least') return a.count - b.count;
        return b.dysfunctionRate - a.dysfunctionRate;
      });
  }, [stats, search, activeCategory, sortBy]);

  const summary = useMemo(() => {
    const total = stats.length;
    const masters = stats.filter(s => s.masteryLevel === 'Master').length;
    const novices = stats.filter(s => s.masteryLevel === 'Novice').length;
    const totalLogs = stats.reduce((sum, s) => sum + s.count, 0);
    
    const priorities = [...stats]
      .sort((a, b) => {
        if (a.count === 0 && b.count > 0) return -1;
        if (b.count === 0 && a.count > 0) return 1;
        return b.dysfunctionRate - a.dysfunctionRate;
      })
      .slice(0, 3);

    return { total, masters, novices, totalLogs, priorities };
  }, [stats]);

  const handleItemClick = (stat: MasteryStat) => {
    if (stat.category === 'Muscles') {
      setSelectedMuscle(stat.name);
    } else if (stat.category === 'Reflexes') {
      const reflex = PRIMITIVE_REFLEXES.find(r => r.name === stat.name);
      if (reflex) setSelectedReflex(reflex);
    } else if (stat.category === 'Brain Zones') {
      // This includes Cranial Nerves as they are mapped in BRAIN_REFLEX_POINTS
      const point = BRAIN_REFLEX_POINTS.find(p => p.id === stat.id || p.name.startsWith(stat.name));
      if (point) setSelectedBrainPoint(point);
    }
  };

  const handleShowNerveInfo = (nerveId: number) => {
    const point = BRAIN_REFLEX_POINTS.find(p => p.id === `cn${nerveId}`);
    if (point) {
      setSelectedBrainPoint(point);
    }
  };

  const handleCommitFocus = async () => {
    setCommitting(true);
    try {
      const items = summary.priorities.map(p => p.name);
      await setWeeklyFocus(items);
      showSuccess("Weekly focus committed! You'll see these reminders in your sessions.");
    } catch {
      showError("Failed to save weekly focus.");
    } finally {
      setCommitting(false);
    }
  };

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="animate-spin text-muted-foreground" size={22} />
    </div>
  );

  return (
      <>
      <div className="space-y-6">
        <PageHeader 
          title="Procedures"
          subtitle="Clinical mastery tracking, protocol proficiency, and interactive reference."
          icon={Trophy}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="h-9 rounded-lg text-[12px] gap-1.5">
                <ArrowLeft size={14} /> Back
              </Button>
              <Button size="sm" onClick={loadStats} variant="outline" className="h-9 rounded-lg px-3 text-[12px] font-medium">
                <RefreshCw size={14} className="mr-1.5" /> Refresh data
              </Button>
            </>
          }
        />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex justify-center mb-4">
            <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 h-9 bg-muted/60 p-1 rounded-lg">
              <TabsTrigger value="mastery" className="flex items-center gap-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg h-7 px-3 font-semibold text-[12px]">
                <TrendingUp size={13} /> Clinical mastery
              </TabsTrigger>
              <TabsTrigger value="reference" className="flex items-center gap-1.5 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs rounded-lg h-7 px-3 font-semibold text-[12px]">
                <Zap size={13} /> Protocol reference
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="mastery" className="space-y-5 mt-0 animate-in fade-in duration-500">
            {/* Practice priority suggestion */}
            {summary.priorities.length > 0 && (
              <Card className="rounded-xl border border-primary/15 bg-primary/5 overflow-hidden">
                <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-[15px] font-semibold tracking-tight flex items-center gap-2 text-foreground">
                          <Lightbulb size={16} className="text-primary-strong" /> Focus on this week
                        </CardTitle>
                        <Badge className="bg-primary/10 text-primary-strong border-none font-medium text-[11px] px-2 py-0.5 rounded-full shadow-none">
                          Study priority
                        </Badge>
                      </div>
                      <CardDescription className="text-muted-foreground text-[13px] mt-0.5">
                        Based on your clinical logs, these components require more practice or have high dysfunction rates.
                      </CardDescription>
                    </div>
                    <Button 
                      size="sm"
                      onClick={handleCommitFocus}
                      disabled={committing}
                      className="h-9 rounded-lg px-3.5 text-[12px] font-medium shrink-0"
                    >
                      {committing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 size={15} className="mr-1.5" />}
                      Commit to this focus
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-2 sm:p-5 sm:pt-2">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {summary.priorities.map((item) => (
                      <div
                        key={item.id}
                        {...clickableProps(() => handleItemClick(item))}
                        className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2.5 transition-colors hover:bg-muted/60 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-foreground break-words">{item.name}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Badge variant="outline" className={cn(
                              "text-[11px] font-medium border-none px-1.5 py-0",
                              item.count === 0 ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary-strong"
                            )}>
                              {item.count === 0 ? 'Unpracticed' : item.masteryLevel}
                            </Badge>
                            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">{item.count} logs</span>
                          </div>
                        </div>
                        <div className="w-7 h-7 shrink-0 rounded-lg bg-muted flex items-center justify-center text-muted-foreground group-hover:text-primary-strong transition-colors">
                          <ArrowRight size={14} />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Mastery Overview Cards */}
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              <div className="grid grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Components", value: summary.total, sub: "Everything you can log", icon: Sparkles, tone: "text-foreground" },
                  { label: "Mastered", value: summary.masters, sub: "11+ logs recorded", icon: ShieldCheck, tone: "text-primary-strong" },
                  { label: "Unpracticed", value: summary.novices, sub: "0–2 logs so far", icon: AlertCircle, tone: "text-chart-destructive" },
                  { label: "Clinical logs", value: summary.totalLogs, sub: "Cumulative experience", icon: Activity, tone: "text-foreground" },
                ].map((t, i) => (
                  <div key={t.label} className={cn("spotlight flex flex-col gap-3 p-4 sm:p-5", i % 2 === 1 && "border-l border-border", i >= 2 && "border-t border-border lg:border-t-0", i === 2 && "lg:border-l")}>
                    <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                      

                      <t.icon size={15} strokeWidth={1.85} className={cn(t.tone === "text-foreground" ? "text-muted-foreground/80" : t.tone)} /> {t.label}
                    </div>
                    <div className={cn("text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums", t.tone)}><CountUp value={t.value} /></div>
                    <div className="text-[11px] text-muted-foreground">{t.sub}</div>
                  </div>
                ))}
              </div>
              {/* Mastery distribution */}
              {summary.total > 0 && (
                <div className="border-t border-border px-4 py-3 sm:px-5">
                  <div className="flex h-2 overflow-hidden rounded-full bg-foreground/[0.06]">
                    <div className="bg-primary transition-[width] duration-700 ease-out-expo" style={{ width: `${(summary.masters / summary.total) * 100}%` }} />
                    <div className="bg-primary/70 transition-[width] duration-700 ease-out-expo" style={{ width: `${(Math.max(0, summary.total - summary.masters - summary.novices) / summary.total) * 100}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Mastered {Math.round((summary.masters / summary.total) * 100)}%</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary/70" /> Learning {Math.round((Math.max(0, summary.total - summary.masters - summary.novices) / summary.total) * 100)}%</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-foreground/15" /> Unpracticed {Math.round((summary.novices / summary.total) * 100)}%</span>
                  </div>
                </div>
              )}
            </div>

            {/* Filters and search */}
            <div className="space-y-4">
              <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between bg-card p-3 rounded-xl border border-border">
                <div className="relative flex-1 w-full min-w-0 lg:max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
                  <Input 
                    placeholder="Search components…" 
                    className="pl-9 bg-muted/50 border-border h-9 rounded-lg text-[13px]"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-0.5 bg-muted/60 p-1 rounded-lg">
                    {['All', 'Muscles', 'Reflexes', 'Brain Zones', 'Techniques'].map((cat) => (
                      <Button 
                        key={cat}
                        variant="ghost"
                        size="sm" 
                        onClick={() => setActiveCategory(cat as any)}
                        className={cn(
                          "rounded-md h-7 px-2.5 font-medium text-[12px] hover:bg-transparent", 
                          activeCategory === cat ? "bg-card text-foreground shadow-xs hover:bg-card" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {cat}
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-0.5 bg-muted/60 p-1 rounded-lg">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSortBy('most')}
                      className={cn("rounded-md h-7 px-2.5 font-medium text-[12px] hover:bg-transparent", sortBy === 'most' ? "bg-card text-foreground shadow-xs hover:bg-card" : "text-muted-foreground hover:text-foreground")}
                    >
                      Most logged
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSortBy('least')}
                      className={cn("rounded-md h-7 px-2.5 font-medium text-[12px] hover:bg-transparent", sortBy === 'least' ? "bg-card text-foreground shadow-xs hover:bg-card" : "text-muted-foreground hover:text-foreground")}
                    >
                      Least logged
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSortBy('dysfunction')}
                      className={cn("rounded-md h-7 px-2.5 font-medium text-[12px] hover:bg-transparent", sortBy === 'dysfunction' ? "bg-card text-foreground shadow-xs hover:bg-card" : "text-muted-foreground hover:text-foreground")}
                    >
                      High dysfunction
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredStats.map((stat) => (
                  <MasteryItemCard 
                    key={stat.id} 
                    stat={stat} 
                    onClick={() => handleItemClick(stat)}
                  />
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="reference" className="mt-0 animate-in fade-in duration-500">
            <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <div className="space-y-1">
                  <h2 className="text-[15px] font-semibold text-foreground tracking-tight">Protocol practice</h2>
                  <p className="text-[13px] text-muted-foreground">Interactive reference for clinical assessments. Practice mode: no data is saved to a client.</p>
                </div>
                <Badge className="self-start md:self-auto bg-primary/10 text-primary-strong border-none font-medium text-[11px] px-2.5 py-0.5 rounded-full shadow-none">
                  Reference only
                </Badge>
              </div>

              <Tabs value={protocolTab} onValueChange={setProtocolTab} className="w-full">
                <div className="mb-4 overflow-x-auto pb-1">
                  <TabsList className="inline-flex h-9 items-center rounded-lg bg-muted/60 p-1 text-muted-foreground">
                    <TabsTrigger 
                      value="cranial-nerves" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Brain className="h-4 w-4 mr-1.5" />
                      Nerves
                    </TabsTrigger>
                    <TabsTrigger 
                      value="primitive-reflexes" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Zap className="h-4 w-4 mr-1.5" />
                      Reflexes
                    </TabsTrigger>
                    <TabsTrigger 
                      value="brain-zones" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Activity className="h-4 w-4 mr-1.5" />
                      Brain Zones
                    </TabsTrigger>
                    <TabsTrigger 
                      value="muscles" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Dumbbell className="h-4 w-4 mr-1.5" />
                      Muscles
                    </TabsTrigger>
                    <TabsTrigger 
                      value="mechanoreceptive" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Activity className="h-4 w-4 mr-1.5" />
                      Mechano
                    </TabsTrigger>
                    <TabsTrigger 
                      value="emotions" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Heart className="h-4 w-4 mr-1.5" />
                      Emotions
                    </TabsTrigger>
                    <TabsTrigger 
                      value="heart-wall" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Shield className="h-4 w-4 mr-1.5" />
                      Heart Wall
                    </TabsTrigger>
                    <TabsTrigger 
                      value="trauma-clearing" 
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-lg h-7 px-3 text-[12px] font-medium transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs hover:text-foreground"
                    >
                      <Wind className="h-4 w-4 mr-1.5" />
                      Trauma
                    </TabsTrigger>
                  </TabsList>
                </div>
                
                <div className="animate-in slide-in-from-bottom-4 duration-500">
                  <TabsContent value="cranial-nerves" className="mt-0 focus-visible:ring-0">
                    <CranialNerveAssessment 
                      appointmentId={SANDBOX_ID} 
                      priorityPattern={null}
                      updatePriorityPattern={async () => {}}
                      showImages={true}
                      onShowInfo={handleShowNerveInfo}
                    />
                  </TabsContent>
                  
                  <TabsContent value="primitive-reflexes" className="mt-0 focus-visible:ring-0">
                    <PrimitiveReflexAssessment 
                      appointmentId={SANDBOX_ID} 
                      priorityPattern={null}
                      updatePriorityPattern={async () => {}}
                    />
                  </TabsContent>

                  <TabsContent value="brain-zones" className="mt-0 focus-visible:ring-0">
                    <BrainZoneAssessment 
                      priorityPattern={null}
                      updatePriorityPattern={async () => {}}
                      showImages={true}
                    />
                  </TabsContent>

                  <TabsContent value="muscles" className="mt-0 focus-visible:ring-0">
                    <MuscleAssessment 
                      priorityPattern={null}
                      updatePriorityPattern={async () => {}}
                      showImages={true}
                    />
                  </TabsContent>

                  <TabsContent value="mechanoreceptive" className="mt-0 focus-visible:ring-0">
                    <MechanoreceptiveAssessment 
                      appointmentId={SANDBOX_ID}
                      onSave={(_summary) => {}}
                    />
                  </TabsContent>

                  <TabsContent value="emotions" className="mt-0 focus-visible:ring-0">
                    <EmotionsProtocolReference />
                  </TabsContent>

                  <TabsContent value="heart-wall" className="mt-0 focus-visible:ring-0">
                    <HeartWallProtocol />
                  </TabsContent>
                  <TabsContent value="trauma-clearing" className="mt-0 focus-visible:ring-0">
                    <TraumaClearingProtocol />
                  </TabsContent>
                </div>
              </Tabs>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Modals */}
      <MuscleInfoModal 
        muscleName={selectedMuscle}
        open={!!selectedMuscle}
        onOpenChange={(open) => !open && setSelectedMuscle(null)}
      />

      <PrimitiveReflexModal 
        reflex={selectedReflex}
        open={!!selectedReflex}
        onOpenChange={(open) => !open && setSelectedReflex(null)}
      />

      <BrainReflexModal 
        point={selectedBrainPoint}
        primaryUrl={selectedBrainPoint ? customImages[selectedBrainPoint.id]?.primaryUrl : null}
        secondaryUrl={selectedBrainPoint ? customImages[selectedBrainPoint.id]?.secondaryUrl : null}
        tertiaryUrl={selectedBrainPoint ? customImages[selectedBrainPoint.id]?.tertiaryUrl : null}
        open={!!selectedBrainPoint}
        onOpenChange={(open) => !open && setSelectedBrainPoint(null)}
      />
      </>
  );
};

const ProceduresPage = () => (
  <AppLayout>
    <ProceduresTool />
  </AppLayout>
);

export default ProceduresPage;