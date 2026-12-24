import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Mic,
  Target,
  Sparkles,
  BookOpen,
  Wand2,
  Copy,
  Check,
  Trophy,
  ArrowRight,
  MessageSquare,
  Code,
  Heart,
} from "lucide-react";
import AppLayout from "@/components/crm/AppLayout";

import { cn } from "@/lib/utils";
import { showSuccess, showError } from "@/utils/toast";
import { format } from "date-fns";
import { usePrivacyMode } from "@/hooks/use-privacy-mode";
import PageHeader from "@/components/shared/PageHeader";

const CLAUDE_MARKETING_CHAT = "https://claude.ai/chat/e4805343-71a0-48fc-a1e0-4d2dde541a88";
const GEMINI_BUSINESS_CHAT = "https://gemini.google.com/app/5d5d4bcde141a99a";

const MARKETING_TABS = [
  { id: "guide", label: "The OS guide", icon: BookOpen },
  { id: "studio", label: "Prompt studio", icon: Wand2 },
  { id: "templates", label: "Template studio", icon: Code },
] as const;

export function MarketingEngineTool() {
 const { isPrivate } = usePrivacyMode();
 const [activeTab, setActiveTab] = useState("guide");
 const [recentWins, setRecentWins] = useState<any[]>([]);
 const [vaultWins, setVaultWins] = useState<any[]>([]);
 const [selectedWin, setSelectedWin] = useState<string>("custom");
 const [outputFormat, setOutputFormat] = useState("kit_broadcast");
 const [cta, setCta] = useState("book_session");

 const [customStory, setCustomStory] = useState("");
 const [customInsight, setCustomInsight] = useState("");
 const [copied, setCopied] = useState(false);
 const [templateCopied, setTemplateCopied] = useState(false);

 useEffect(() => {
 const fetchData = async () => {
 const [appsRes, winsRes] = await Promise.all([
 supabase
 .from('appointments')
 .select('id, goal, issue, bolt_score, date, clients(name)')
 .eq('status', 'Completed')
 .not('issue', 'is', null)
 .order('date', { ascending: false })
 .limit(10),
 supabase
 .from('client_wins')
 .select('*')
 .order('created_at', { ascending: false })
 ]);

 if (appsRes.data) setRecentWins(appsRes.data);
 if (winsRes.data) setVaultWins(winsRes.data);
 };
 fetchData();
 }, []);

 const generatedPrompt = useMemo(() => {
 let contextText = "";

 if (selectedWin === "custom") {
 contextText = `STORY/EXPERIENCE:\n${customStory || "[Insert your story here]"}\n\nCORE INSIGHT/LESSON:\n${customInsight || "[Insert the main takeaway here]"}`;
 } else if (selectedWin.startsWith('vault-')) {
 const win = vaultWins.find(w => `vault-${w.id}` === selectedWin);
 if (win) {
 contextText = `CLIENT TESTIMONIAL:\n"${win.content}"\n- Client: ${win.client_name}\n- Context: ${win.context}\n\nTASK: Use this testimonial as social proof to explain a clinical concept.`;
 }
 } else {
 const win = recentWins.find(w => w.id === selectedWin);
 if (win) {
 contextText = `CLINICAL CASE STUDY (Anonymized):\n- Client Issue: ${win.issue}\n- Client Goal: ${win.goal}\n- Clinical Outcome: ${win.bolt_score ? `Physiological markers improved (e.g., BOLT score reached ${win.bolt_score}s). ` : ''}The nervous system shifted from a state of threat to a state of safety and integration.`;
 }
 }

 const formatInstruction =
 outputFormat === "kit_broadcast" ? "Create a high-value Kit (ConvertKit) Broadcast email. Include 3 variations of a compelling subject line. Use a personal, one-to-one tone. Format with plenty of white space for readability in the Kit editor. Ensure the content fits perfectly into the 'Antigravity Clinical Standard' HTML template." :
 outputFormat === "3_emails" ? "Create a 3-part Kit sequence (Monday: Story/Hook, Wednesday: Value/Education, Friday: Offer/Call to Action). Include engaging subject lines and preview text for each." :
 outputFormat === "linkedin" ? "Create an engaging LinkedIn post formatted with short, punchy paragraphs. Start with a strong hook, deliver the value, and end with the call to action." :
 "Create a 5-slide Instagram carousel script. Slide 1: Hook, Slides 2-4: Value/Education, Slide 5: Call to Action.";

 const ctaInstruction =
 cta === "book_session" ? "Encourage the reader to book an initial kinesiology assessment to identify their own nervous system blocks." :
 cta === "reply" ? "Ask the reader to reply to this email with their biggest current struggle related to this topic." :
 "Direct the reader to check out my latest resource or worksheet on this topic.";

 return `Act as an expert copywriter for a functional neurology and kinesiology practice. I want to share a clinical insight to educate my audience, demonstrate authority, and build trust.

CONTEXT TO USE:
${contextText}

TASK:
${formatInstruction}

TONE & STYLE:
- Professional, empathetic, and insightful.
- Authoritative but accessible (avoid overly dense medical jargon, explain concepts simply).
- Use a storytelling framework: Hook -> Conflict -> Resolution (Insight) -> Action.

CALL TO ACTION:
${ctaInstruction}

Please provide the final output ready to be reviewed.`;
 }, [selectedWin, recentWins, vaultWins, customStory, customInsight, outputFormat, cta]);

 const handleCopy = () => {
 navigator.clipboard.writeText(generatedPrompt);
 setCopied(true);
 showSuccess("Prompt copied to clipboard!");
 setTimeout(() => setCopied(false), 2000);
 };

 const handleCopyTemplate = async () => {
 try {
 const response = await fetch('/kit-template.html');
 let text = await response.text();
 text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
 navigator.clipboard.writeText(text.trim());
 setTemplateCopied(true);
 showSuccess("Clean HTML Template copied!");
 setTimeout(() => setTemplateCopied(false), 2000);
 } catch {
 showError("Failed to load template file.");
 }
 };

 return (
 // Page padding comes from the host: BusinessPage on /marketing and
 // AppLayout on the standalone wrapper. Keep this root padding-free.
 <div className="space-y-8 animate-in fade-in duration-500">
 <PageHeader
 title="Marketing engine"
 subtitle="Turn clinical wins and raw thoughts into distribution-ready assets for your Kit newsletter."
 icon={Mic}
 actions={
 // No "Back" button — this is a tab within the Business Hub, reached via
 // the sidebar nav, not a standalone route.
 <div className="flex flex-wrap gap-2">
 <Button asChild variant="outline" size="sm" className="h-9 rounded-xl px-3 text-[13px]">
 <a href={CLAUDE_MARKETING_CHAT} target="_blank" rel="noopener noreferrer">
 <MessageSquare size={14} className="text-primary-strong" /> Claude
 </a>
 </Button>
 <Button asChild variant="outline" size="sm" className="h-9 rounded-xl px-3 text-[13px]">
 <a href={GEMINI_BUSINESS_CHAT} target="_blank" rel="noopener noreferrer">
 <Sparkles size={14} className="text-primary-strong" /> Gemini
 </a>
 </Button>
 </div>
 }
 />

 <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
 {/* Plain underline tabs — same pattern as the Rates & audit tabs. */}
 <div className="no-scrollbar flex gap-4 overflow-x-auto border-b border-border sm:gap-6" role="tablist" aria-label="Marketing tools">
 {MARKETING_TABS.map((t) => (
 <button
 key={t.id}
 type="button"
 role="tab"
 aria-selected={activeTab === t.id}
 onClick={() => setActiveTab(t.id)}
 className={cn(
 "-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 py-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25",
 activeTab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
 )}
 >
 <t.icon size={14} strokeWidth={1.9} className="hidden shrink-0 sm:block" /> {t.label}
 </button>
 ))}
 </div>

 <TabsContent value="guide" className="mt-0 space-y-8">
 <section className="space-y-3">
 <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
 <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
 <Mic size={15} className="text-primary" /> Capture a thought
 </h2>
 <span className="text-xs text-muted-foreground">Raw voice memos or clinical insights</span>
 </div>
 <Textarea
 placeholder="Paste a raw voice memo transcript or type a quick clinical insight here..."
 className="min-h-[140px] rounded-lg border-border bg-card p-3 text-[13px] leading-relaxed"
 value={customStory}
 onChange={(e) => setCustomStory(e.target.value)}
 />
 <div className="flex justify-end">
 <Button onClick={() => setActiveTab('studio')} className="h-9 rounded-lg text-[13px]">
 Process with AI <ArrowRight size={14} />
 </Button>
 </div>
 </section>

 <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
 <section>
 <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-2">
 <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
 <Trophy size={15} className="text-muted-foreground" /> The wins vault
 </h2>
 <span className="text-xs text-muted-foreground">{recentWins.length} case stories</span>
 </div>
 {recentWins.length === 0 ? (
 <p className="py-4 text-[13px] text-muted-foreground">No completed sessions with a recorded issue yet.</p>
 ) : (
 <ul className="divide-y divide-border/60">
 {recentWins.map(win => (
 <li key={win.id}>
 <button
 type="button"
 onClick={() => { setSelectedWin(win.id); setActiveTab('studio'); }}
 className="group flex w-full items-start gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
 >
 <div className="min-w-0 flex-1">
 <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
 <span className={cn("font-medium", isPrivate && "blur-sm")}>{win.clients?.name}</span>
 <span>·</span>
 <span className="tabular-nums">{format(new Date(win.date), "d MMM")}</span>
 </div>
 <p className="mt-0.5 break-words text-[13px] font-medium leading-snug text-foreground">{win.issue}</p>
 </div>
 <ArrowRight size={14} className="mt-0.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70" />
 </button>
 </li>
 ))}
 </ul>
 )}
 </section>

 <section>
 <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-2">
 <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
 <Heart size={15} className="text-muted-foreground" /> Testimonials
 </h2>
 <span className="text-xs text-muted-foreground">{vaultWins.length} nice words</span>
 </div>
 {vaultWins.length === 0 ? (
 <p className="py-4 text-[13px] text-muted-foreground">Nothing in the wins vault yet.</p>
 ) : (
 <ul className="divide-y divide-border/60">
 {vaultWins.map(win => (
 <li key={win.id}>
 <button
 type="button"
 onClick={() => { setSelectedWin(`vault-${win.id}`); setActiveTab('studio'); }}
 className="group flex w-full items-start gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
 >
 <div className="min-w-0 flex-1">
 <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
 <span className="font-medium">{win.client_name}</span>
 <span>·</span>
 <span className="tabular-nums">{format(new Date(win.created_at), "d MMM")}</span>
 </div>
 <p className="mt-0.5 break-words text-[13px] leading-relaxed text-muted-foreground">"{win.content}"</p>
 </div>
 <ArrowRight size={14} className="mt-0.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70" />
 </button>
 </li>
 ))}
 </ul>
 )}
 </section>
 </div>
 </TabsContent>

 <TabsContent value="studio" className="mt-0">
 <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
 <section className="space-y-5 lg:col-span-2">
 <div className="flex items-center gap-2 border-b border-border pb-2">
 <Target size={15} className="text-primary" />
 <h2 className="text-sm font-semibold text-foreground">Prompt configuration</h2>
 </div>

 <div className="space-y-1.5">
 <label className="text-[11px] font-medium text-muted-foreground">1. Content source</label>
 <Select value={selectedWin} onValueChange={setSelectedWin}>
 <SelectTrigger className="h-9 rounded-lg border-border bg-card text-[13px]">
 <SelectValue />
 </SelectTrigger>
 <SelectContent>
 <SelectItem value="custom" className="text-[13px] font-medium">From scratch / custom story</SelectItem>

 <SelectGroup>
 <SelectLabel className="px-2 py-1.5 text-[11px] font-medium normal-case tracking-normal text-muted-foreground">Testimonials (nice words)</SelectLabel>
 {vaultWins.map(win => (
 <SelectItem key={win.id} value={`vault-${win.id}`}>
 {win.client_name}: {win.content.substring(0,30)}...
 </SelectItem>
 ))}
 </SelectGroup>

 <SelectGroup>
 <SelectLabel className="px-2 py-1.5 text-[11px] font-medium normal-case tracking-normal text-muted-foreground">Clinical wins (cases)</SelectLabel>
 {recentWins.map(win => (
 <SelectItem key={win.id} value={win.id}>
 {win.clients?.name} - {win.issue?.substring(0,30)}...
 </SelectItem>
 ))}
 </SelectGroup>
 </SelectContent>
 </Select>
 </div>

 {selectedWin === "custom" && (
 <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
 <div className="space-y-1.5">
 <label className="text-[11px] font-medium text-muted-foreground">Story / experience</label>
 <Textarea placeholder="Briefly describe what happened..." value={customStory} onChange={e => setCustomStory(e.target.value)} className="h-20 resize-none rounded-lg border-border bg-card text-[13px]" />
 </div>
 <div className="space-y-1.5">
 <label className="text-[11px] font-medium text-muted-foreground">Core insight / lesson</label>
 <Input placeholder="What is the takeaway?" value={customInsight} onChange={e => setCustomInsight(e.target.value)} className="h-9 rounded-lg border-border bg-card text-[13px]" />
 </div>
 </div>
 )}

 <div className="space-y-1.5 border-t border-border pt-4">
 <label className="text-[11px] font-medium text-muted-foreground">2. Output format</label>
 <Select value={outputFormat} onValueChange={setOutputFormat}>
 <SelectTrigger className="h-9 rounded-lg border-border bg-card text-[13px]">
 <SelectValue />
 </SelectTrigger>
 <SelectContent>
 <SelectItem value="kit_broadcast">Single Kit broadcast</SelectItem>
 <SelectItem value="3_emails">3-part Kit sequence</SelectItem>
 <SelectItem value="linkedin">LinkedIn post</SelectItem>
 <SelectItem value="instagram">Instagram carousel script</SelectItem>
 </SelectContent>
 </Select>
 </div>

 <div className="space-y-1.5">
 <label className="text-[11px] font-medium text-muted-foreground">3. Call to action</label>
 <Select value={cta} onValueChange={setCta}>
 <SelectTrigger className="h-9 rounded-lg border-border bg-card text-[13px]">
 <SelectValue />
 </SelectTrigger>
 <SelectContent>
 <SelectItem value="book_session">Book a session</SelectItem>
 <SelectItem value="reply">Reply to email</SelectItem>
 <SelectItem value="resource">Download resource</SelectItem>
 </SelectContent>
 </Select>
 </div>
 </section>

 <section className="lg:col-span-3">
 <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-2">
 <div>
 <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
 <Wand2 size={15} className="text-primary" /> Generated prompt
 </h2>
 <p className="mt-0.5 text-xs text-muted-foreground">Copy and paste this into Claude or ChatGPT.</p>
 </div>
 <Button
 variant="outline"
 size="sm"
 onClick={handleCopy}
 className={cn("h-8 gap-1.5 rounded-lg text-[13px]", copied && "border-primary/30 bg-primary/10 text-primary-strong")}
 >
 {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy prompt"}
 </Button>
 </div>
 <div className="min-h-[280px] whitespace-pre-wrap break-words rounded-xl bg-muted/50 p-4 font-mono text-[12px] leading-relaxed text-foreground">
 {generatedPrompt}
 </div>
 </section>
 </div>
 </TabsContent>

 <TabsContent value="templates" className="mt-0">
 <section className="max-w-2xl space-y-4">
 <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
 <div className="flex items-start gap-3">
 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
 <Code size={16} />
 </div>
 <div>
 <h2 className="text-sm font-semibold text-foreground">Kit HTML template</h2>
 <p className="mt-0.5 text-xs text-muted-foreground">The "Antigravity Clinical Standard" layout.</p>
 </div>
 </div>
 <Button
 onClick={handleCopyTemplate}
 size="sm"
 className={cn("h-8 gap-1.5 rounded-lg text-[13px]", templateCopied && "bg-primary/10 text-primary-strong shadow-none")}
 >
 {templateCopied ? <Check size={14} /> : <Copy size={14} />} {templateCopied ? "Copied" : "Copy HTML"}
 </Button>
 </div>
 <div className="rounded-xl bg-muted/50 p-4">
 <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">How to use</h3>
 <ol className="list-decimal space-y-2 pl-4 text-[13px] text-muted-foreground">
 <li>Copy the HTML code using the button above.</li>
 <li>In Kit, go to <strong className="font-medium text-foreground">Send {" > "} Email Templates</strong>.</li>
 <li>Click <strong className="font-medium text-foreground">+ New Email Template</strong> and select <strong className="font-medium text-foreground">HTML</strong>.</li>
 <li>Paste the code and save it as "Antigravity Standard".</li>
 </ol>
 </div>
 </section>
 </TabsContent>
 </Tabs>
 </div>
 );
};

const MarketingEnginePage = () => (
 <AppLayout>
  <MarketingEngineTool />
 </AppLayout>
);

export default MarketingEnginePage;
