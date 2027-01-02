import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { trackConversion, trackEvent } from "@/lib/analytics";

const OnboardingSuccessPage = () => {
  useEffect(() => {
    trackEvent("purchase", { currency: "AUD", value: 1 });
    trackConversion(undefined, 1, "AUD");
  }, []);

  return (
    <PublicShell
      pageTitle="Payment received · Resonance Kinesiology"
      icon={CheckCircle2}
      title="You're all set"
      description="Your payment is confirmed and your session is locked in. You'll find the booking details in your confirmation email."
    >
      <p className="border-t border-border pt-6 text-[13px] text-muted-foreground">
        <span className="font-medium text-foreground">Daniele Buatti</span> · Functional Neuro Health
      </p>
    </PublicShell>
  );
};

export default OnboardingSuccessPage;
