import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Brain, FileText, Printer } from "lucide-react";
import AppLayout from "@/components/crm/AppLayout";
import PageHeader from "@/components/shared/PageHeader";
import SearchableClientSelect from "@/components/crm/SearchableClientSelect";
import LimitingBeliefsTool from "@/components/crm/LimitingBeliefsTool";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const readParams = () => new URLSearchParams(window.location.search);

/**
 * Live Belief Shifting workspace.
 * /belief-shifting                    — pick a client (or self-work)
 * /belief-shifting?client=<id>        — linked to a client record
 * /belief-shifting?appointment=<id>   — linked to an appointment + its client
 */
const BeliefShiftingPage = () => {
  const navigate = useNavigate();
  const [initial] = useState(readParams);
  const [appointmentId] = useState<string | undefined>(initial.get("appointment") || undefined);
  const [clientId, setClientId] = useState<string | undefined>(initial.get("client") || undefined);
  const [clientName, setClientName] = useState<string | null>(null);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(initial.get("client") || initial.get("appointment")));

  useEffect(() => {
    let cancelled = false;

    (async () => {
      let resolvedId = clientId;
      let resolvedName: string | null = null;

      if (appointmentId) {
        const { data: appt } = await supabase
          .from("appointments")
          .select("client_id, clients(name)")
          .eq("id", appointmentId)
          .maybeSingle();
        if (appt && !cancelled) {
          const row = appt as { client_id?: string; clients?: { name?: string } | { name?: string }[] };
          const linked = Array.isArray(row.clients) ? row.clients[0]?.name : row.clients?.name;
          if (!resolvedId && row.client_id) {
            resolvedId = row.client_id;
            setClientId(row.client_id);
          }
          if (linked) resolvedName = linked;
        }
      }

      if (resolvedId && !resolvedName) {
        const { data: client } = await supabase
          .from("clients")
          .select("name")
          .eq("id", resolvedId)
          .maybeSingle();
        if (client?.name) resolvedName = client.name;
      }

      if (!cancelled) {
        setClientName(resolvedName);
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // Only on mount — params are captured once so MainLayout's URL-key remount
    // stays an entry-point behaviour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (appointmentId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, name, practices")
        .contains("practices", ["kinesiology"])
        .order("name", { ascending: true })
        .limit(500);
      if (!cancelled) {
        setClients((data || []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name })));
      }
    })();
    return () => { cancelled = true; };
  }, [appointmentId]);

  const pickClient = (id: string) => {
    const name = clients.find((c) => c.id === id)?.name ?? null;
    setClientId(id || undefined);
    setClientName(name);
    navigate(id ? `/belief-shifting?client=${id}` : "/belief-shifting", { replace: true });
  };

  return (
    <AppLayout variant="workspace">
      <div className="space-y-6">
        <PageHeader
          icon={Brain}
          title="Belief shifting"
          subtitle={
            clientName
              ? `Live session workspace with ${clientName} — instructions beside the inputs.`
              : subtitleFor(appointmentId)
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {appointmentId && (
                <Button asChild variant="outline" size="sm" className="h-9 rounded-lg text-[13px]">
                  <Link to={`/appointments/${appointmentId}`}>
                    <ArrowLeft size={14} className="mr-1.5" /> Session
                  </Link>
                </Button>
              )}
              {!appointmentId && (
                <div className="w-full sm:w-[220px]">
                  <SearchableClientSelect
                    clients={clients}
                    value={clientId ?? ""}
                    onSelect={pickClient}
                    placeholder={loading ? "Loading…" : "Link to a client…"}
                    disabled={loading}
                  />
                </div>
              )}
              <Button asChild variant="outline" size="sm" className="h-9 rounded-lg text-[13px]">
                <Link to="/resources/belief-shifting/worksheet">
                  <FileText size={14} className="mr-1.5" /> Worksheet
                </Link>
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="h-9 rounded-lg text-[13px]">
                <Printer size={14} className="mr-1.5" /> Print
              </Button>
            </div>
          }
        />

        {loading ? (
          <div className="py-16 text-center text-[13px] text-muted-foreground">Loading client…</div>
        ) : (
          <LimitingBeliefsTool
            clientId={clientId}
            appointmentId={appointmentId}
            clientName={clientName}
            singlePage
          />
        )}
      </div>
    </AppLayout>
  );
};

const subtitleFor = (appointmentId?: string) =>
  appointmentId
    ? "Linked to today's appointment — everything saves to the client record."
    : "The script, the inputs and the checks in one place. Link a client to save to their record.";

export default BeliefShiftingPage;
