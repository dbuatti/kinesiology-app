import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/crm/AppLayout';
import PageHeader from '@/components/shared/PageHeader';
import { SITE_MAP } from '@/utils/site-audit';
import {
  FileText,
  Printer,
  Copy,
  Check,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Database,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { showSuccess } from '@/utils/toast';
import { supabase } from '@/integrations/supabase/client';

const ACTUAL_ROUTES = new Set([
  "/", "/login", "/onboarding/welcome", "/onboarding/:id", "/voice-onboarding/:email",
  "/notes-doc", "/resources/cranial-nerves/print", "/resources/cranial-nerves/worksheet",
  "/resources/primitive-reflexes/worksheet", "/resources/heart-wall/print",
  "/resources/brain-zones/print", "/resources/joint-actions/print", "/resources/print",
  "/clients", "/clients/:id", "/availability", "/schedule", "/appointments/:id",
  "/appointments/:id/protocols", "/oversight", "/oversight/follow-up",
  "/resources/ai-prompt", "/calendar",
  "/identity-map", "/practice/journal", "/practice/self", "/morning-program",
  "/identity-shifting", "/identity-alignment", "/limiting-beliefs", "/fractals",
  "/resources", "/resources/cogs", "/peace-framework", "/practice/procedures",
  "/practice/quiz", "/practice/calibrate", "/practice/corrections",
  "/resources/worksheets/north-star", "/resources/worksheets/week-3",
  "/resources/worksheets/fear-creativity", "/resources/worksheets/inner-awareness",
  "/resources/worksheets/anger-flow", "/resources/worksheets/business-model",
  "/resources/worksheets/where-your-value-begins",
  "/resources/worksheets/money-security-freedom",
  "/voice", "/voice/clients", "/voice/clients/new",
  "/business", "/business/dashboard", "/business/overview",
  "/business/marketing-engine", "/business/client-audit", "/business/follow-up",
  "/settings", "/settings/import", "/settings/debug", "/settings/demo",
  "/settings/audit", "/settings/workflows",
  "/voice/paid", "/onboarding/success",
]);

const TABLE_AUDIT = [
  "appointments", "clients", "voice_bookings", "profiles",
  "event_pricing", "webhook_failures", "voice_onboarding",
  "client_wins",
] as const;

interface TableHealth {
  name: string;
  status: "loading" | "ok" | "error";
  count: number | null;
  detail?: string;
}

const SiteAuditPage = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [tableHealth, setTableHealth] = useState<TableHealth[]>(TABLE_AUDIT.map(t => ({ name: t, status: "loading", count: null })));
  const [auditing, setAuditing] = useState(false);

  const runAudit = async () => {
    setAuditing(true);
    setTableHealth(TABLE_AUDIT.map(t => ({ name: t, status: "loading", count: null })));
    const results = await Promise.allSettled(
      TABLE_AUDIT.map(async (name) => {
        const { count, error } = await supabase
          .from(name)
          .select("*", { count: "exact", head: true });
        if (error) throw error;
        return { name, count: count ?? 0 };
      })
    );
    setTableHealth(results.map((r, i) => {
      if (r.status === "fulfilled") return { name: TABLE_AUDIT[i], status: "ok" as const, count: r.value.count };
      return { name: TABLE_AUDIT[i], status: "error" as const, count: null, detail: String(r.reason) };
    }));
    setAuditing(false);
    showSuccess("Database audit complete");
  };

  useEffect(() => { runAudit(); }, []);

  const annotated = useMemo(() =>
    SITE_MAP.map(p => ({
      ...p,
      routeExists: ACTUAL_ROUTES.has(p.path),
    })),
  []);

  const covered = annotated.filter(p => p.routeExists).length;
  const missing = annotated.filter(p => !p.routeExists);

  const filtered = annotated.filter(p =>
    !search ||
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  const handleCopyMarkdown = () => {
    let md = "# Resonance CRM: Site Audit & Content Breakdown\n\n";
    annotated.forEach(p => {
      md += `## ${p.title}\n`;
      md += `**Path:** \`${p.path}\`  \n`;
      md += `**Status:** ${p.routeExists ? "✅ Route exists" : "❌ Route not found"}  \n`;
      md += `**Category:** ${p.category}  \n`;
      md += `**Description:** ${p.description}\n\n`;
      md += `**Key Features:**\n`;
      p.keyFeatures.forEach(f => md += `- ${f}\n`);
      md += `\n---\n\n`;
    });
    if (missing.length) {
      md += `## Missing Routes\n`;
      missing.forEach(p => { md += `- ${p.title} (\`${p.path}\`)\n`; });
      md += `\n`;
    }
    navigator.clipboard.writeText(md);
    setCopied(true);
    showSuccess("Markdown breakdown copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppLayout>
      <div className="space-y-8 animate-in fade-in duration-500 pb-20">
        <PageHeader
          title="Site Audit & Breakdown"
          subtitle={`${annotated.length} documented pages · ${covered} verified routes`}
          icon={FileText}
          actions={
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button variant="outline" onClick={() => navigate(-1)} className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-medium">
                <ArrowLeft size={14} /> Back
              </Button>
              <Button variant="outline" onClick={handleCopyMarkdown} className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-medium">
                {copied ? <Check size={15} /> : <Copy size={15} />}
                Copy markdown
              </Button>
              <Button onClick={() => window.print()} className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-medium">
                <Printer size={15} /> Print audit
              </Button>
            </div>
          }
        />

        {/* Stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <div className="text-lg font-semibold tabular-nums text-primary-strong">{annotated.length}</div>
            <div className="text-xs font-medium text-muted-foreground">Documented pages</div>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <div className="text-lg font-semibold tabular-nums text-primary-strong">{covered}</div>
            <div className="text-xs font-medium text-muted-foreground">Verified routes</div>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <div className="text-lg font-semibold tabular-nums text-warning-strong">{missing.length}</div>
            <div className="text-xs font-medium text-muted-foreground">Missing routes</div>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-4 text-center">
            <div className="text-lg font-semibold tabular-nums text-destructive-strong">{tableHealth.filter(t => t.status === "error").length}</div>
            <div className="text-xs font-medium text-muted-foreground">Database issues</div>
          </div>
        </div>

        {/* Database audit */}
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs">
          <div className="flex items-center justify-between p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary-strong"><Database size={16} /></div>
              <div>
                <h3 className="font-semibold text-foreground text-sm">Database audit</h3>
                <p className="text-xs text-muted-foreground font-medium">{tableHealth.filter(t => t.status === "ok").length}/{TABLE_AUDIT.length} tables accessible</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={runAudit} disabled={auditing} className="rounded-xl text-xs">
              {auditing ? <Loader2 size={12} className="animate-spin mr-1" /> : <RefreshCw size={12} className="mr-1" />}
              {auditing ? "Scanning..." : "Re-scan"}
            </Button>
          </div>
          <div className="px-5 pb-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {tableHealth.map(t => (
                <div key={t.name} className={cn(
                  "flex items-center gap-2 p-3 rounded-xl border text-xs",
                  t.status === "loading" ? "border-border bg-muted/30" :
                  t.status === "ok" ? "border-primary/25 bg-primary/10" :
                  "border-destructive/25 bg-destructive/10"
                )}>
                  {t.status === "loading" ? <Loader2 size={12} className="animate-spin text-muted-foreground" /> :
                   t.status === "ok" ? <CheckCircle2 size={12} className="text-primary-strong shrink-0" /> :
                   <XCircle size={12} className="text-destructive shrink-0" />}
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{t.name}</div>
                    <div className="text-muted-foreground">
                      {t.status === "loading" ? "..." :
                       t.status === "ok" ? `${t.count?.toLocaleString()} rows` :
                       "N/A"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md print:hidden">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
          <Input
            aria-label="Filter pages"
            placeholder="Filter pages…"
            className="h-9 rounded-lg pl-9 text-[13px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Page list */}
        <div className="grid grid-cols-1 gap-6">
          {filtered.map((page) => (
            <div key={page.path} className={cn(
              "rounded-2xl border overflow-hidden transition-all",
              page.routeExists ? "border-border/60 bg-card" : "border-chart-amber/25 bg-chart-amber/5"
            )}>
              <div className="p-6">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Badge className={cn(
                        "border-none font-semibold text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded-full",
                        page.category === 'Clinical' ? "bg-destructive/10 text-destructive-strong" :
                        page.category === 'Practice' ? "bg-primary/10 text-primary-strong" :
                        page.category === 'Business' ? "bg-chart-amber/15 text-warning-strong" :
                        "bg-muted text-muted-foreground"
                      )}>
                        {page.category}
                      </Badge>
                      <code className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {page.path}
                      </code>
                      {page.routeExists
                        ? <Badge variant="success" className="border-none text-[10px] font-semibold"><CheckCircle2 size={10} className="mr-1" />Route verified</Badge>
                        : <Badge variant="warning" className="border-none text-[10px] font-semibold"><AlertTriangle size={10} className="mr-1" />Route missing</Badge>}
                    </div>

                    <h3 className="text-xl font-semibold text-foreground">{page.title}</h3>
                    <p className="text-sm text-muted-foreground font-medium leading-relaxed max-w-3xl">
                      {page.description}
                    </p>

                    <div className="pt-2 space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">Key components</p>
                      <div className="flex flex-wrap gap-2">
                        {page.keyFeatures.map(feature => (
                          <span key={feature} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-muted/50 border border-border text-xs font-semibold text-muted-foreground">
                            <CheckCircle2 size={10} className="text-primary-strong shrink-0" />
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="rounded-2xl border border-border bg-muted/50 p-8">
          <div className="flex flex-col items-center gap-6 md:flex-row">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-strong">
              <ShieldCheck size={30} strokeWidth={1.85} />
            </div>
            <div className="space-y-1 text-center md:text-left">
              <h4 className="text-lg font-semibold text-foreground">Audit summary</h4>
              <p className="text-sm font-medium leading-relaxed text-muted-foreground">
                {covered}/{annotated.length} documented pages verified against {ACTUAL_ROUTES.size} registered routes.
                {missing.length > 0 && ` ${missing.length} documented page${missing.length > 1 ? 's' : ''} without a matching route.`}
                {' '}{tableHealth.filter(t => t.status === "ok").length}/{TABLE_AUDIT.length} database tables accessible.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default SiteAuditPage;
