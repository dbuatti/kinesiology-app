import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { trackConversion, trackEvent } from "@/lib/analytics";

/**
 * Public (no-auth) page clients land on after completing Stripe Checkout.
 * Used as the `success_url` for voice lesson payments.
 */
const VoicePaidPage = () => {
  useEffect(() => {
    trackEvent("purchase", { currency: "AUD", value: 1, item_category: "voice" });
    trackConversion(undefined, 1, "AUD");
  }, []);

  return (
    <PublicShell
      pageTitle="Payment received · Voice Studio"
      wordmark="Voice Studio"
      homeLink={false}
      icon={CheckCircle2}
      title="Thank you"
      description="Your payment is confirmed and your lesson is locked in. You'll find the booking details in your confirmation email — I'm looking forward to working with you."
    >
      <p className="border-t border-border pt-6 text-[13px] text-muted-foreground">
        <span className="font-medium text-foreground">Daniele Buatti</span> · Voice coach
      </p>
    </PublicShell>
  );
};

export default VoicePaidPage;
