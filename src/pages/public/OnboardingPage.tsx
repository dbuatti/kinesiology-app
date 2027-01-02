
import { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { PublicShell, publicPrimaryButton, publicSecondaryButton } from "@/components/layout/PublicShell";
import { usePageTitle } from "@/hooks/use-page-title";
import { Loader2, Link2Off, CheckCircle2, ShieldCheck } from "lucide-react";
import PublicIntakeForm from "@/components/crm/PublicIntakeForm";

const OnboardingPage = () => {
  usePageTitle("Your intake form · Resonance Kinesiology");
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const appointmentId = searchParams.get("appId");
  
  const [client, setClient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchClient = async () => {
      if (!id) {
        setError("Invalid onboarding link. No client ID provided.");
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase.functions.invoke('public-client-onboarding-get', {
          body: { id },
        });
        if (error || data?.error) throw new Error(data?.error || error?.message);
        setClient(data.client);
      } catch (err) {
        console.error("Error fetching client for onboarding:", err);
        setError("Invalid onboarding link. Please check with your practitioner.");
      } finally {
        setLoading(false);
      }
    };

    fetchClient();
  }, [id]);

  const firstName = client?.name?.split(" ")[0] ?? "";

  if (loading) {
    return (
      <div className="landing flex min-h-[100dvh] flex-col items-center justify-center gap-5 bg-background p-6" role="status">
        <BrandLogo className="text-[17px]" />
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <Loader2 className="animate-spin" size={14} /> Preparing your form…
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <PublicShell
        pageTitle="Link not found · Resonance Kinesiology"
        icon={Link2Off}
        title="This link isn't working"
        description={error || "Invalid onboarding link. Please check with your practitioner."}
      >
        <div className="flex flex-col gap-3">
          <Button asChild className={publicPrimaryButton}>
            <Link to="/onboarding/welcome">Find my form by email</Link>
          </Button>
          <Button asChild variant="outline" className={publicSecondaryButton}>
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </PublicShell>
    );
  }

  if (submitted) {
    return (
      <PublicShell
        pageTitle="Form received · Resonance Kinesiology"
        icon={CheckCircle2}
        title={firstName ? `All set, ${firstName}` : "All set"}
        description="Your information has been saved. Thank you for taking the time — it helps me prepare for your session and understand what you've been carrying."
      />
    );
  }

  return (
    <div className="landing min-h-[100dvh] bg-background px-4 pb-16 pt-8 text-foreground sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <BrandLogo className="text-[17px]" />
          <h1 className="mt-10 font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[40px]">
            Welcome, {firstName || "there"}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
            Please take a moment to review and complete your details before our next session.
          </p>
        </div>

        <div className="mt-10 sm:rounded-2xl sm:border sm:border-border/60 sm:bg-card sm:p-10">
          <PublicIntakeForm
            clientId={id!}
            appointmentId={appointmentId}
            initialData={client}
            onSuccess={() => { setSubmitted(true); window.scrollTo(0, 0); }}
          />
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
          <ShieldCheck size={13} aria-hidden="true" /> HIPAA compliant · SSL secure
        </p>
      </div>
    </div>
  );
};

export default OnboardingPage;
