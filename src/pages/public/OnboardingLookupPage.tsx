
import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowRight, ClipboardList } from "lucide-react";
import { PublicShell, publicPrimaryButton } from "@/components/layout/PublicShell";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const OnboardingLookupPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualEmail, setManualEmail] = useState("");
  const emailParam = searchParams.get("email");

  const performLookup = async (emailToLookup: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase.functions.invoke('public-client-lookup', {
        body: { email: emailToLookup },
      });

      if (fetchError || data?.error) throw new Error(data?.error || fetchError?.message);

      if (data?.id) {
        navigate(`/onboarding/${data.id}`, { replace: true });
      } else {
        setError("We couldn't find a booking with that email. Please ensure it's the same email you used on Cal.com.");
      }
    } catch (err) {
      console.error("Lookup error:", err);
      setError("An error occurred while finding your record.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (emailParam) {
      performLookup(emailParam);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: effect/callback is keyed on its real inputs; adding this would re-run every render
  }, [emailParam]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const email = manualEmail.trim();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("That doesn't look like an email address — please check it and try again.");
      return;
    }
    performLookup(email);
  };

  return (
    <PublicShell
      pageTitle="Find your form · Resonance Kinesiology"
      icon={ClipboardList}
      title="Let's find your form"
      description="Enter the email you booked with to open your clinical history form."
    >
      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 py-6 text-[13px] text-muted-foreground">
          <Loader2 className="animate-spin" size={16} /> Looking for your booking…
        </div>
      ) : (
        <form onSubmit={handleManualSubmit} className="space-y-4 text-left">
          <div className="space-y-2">
            <label htmlFor="booking-email" className="text-[13px] font-medium text-foreground">
              Booking email
            </label>
            <Input
              id="booking-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
              aria-invalid={!!error}
              aria-describedby={error ? "booking-email-error" : "booking-email-hint"}
              className="h-12 rounded-xl text-[16px]"
              value={manualEmail}
              onChange={(e) => { setManualEmail(e.target.value); setError(null); }}
              required
            />
            {error && (
              <p id="booking-email-error" role="alert" className="text-[13px] font-medium leading-relaxed text-destructive-strong">
                {error}
              </p>
            )}
          </div>

          <Button type="submit" className={cn(publicPrimaryButton, "w-full gap-2")}>
            Open my form <ArrowRight size={16} />
          </Button>

          <p id="booking-email-hint" className="text-center text-[13px] leading-relaxed text-muted-foreground">
            Your form is created when you book. If you've only just booked, give it a few seconds.
          </p>
        </form>
      )}
    </PublicShell>
  );
};

export default OnboardingLookupPage;
