import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { PublicShell, publicPrimaryButton, publicSecondaryButton } from "@/components/layout/PublicShell";
import { Button } from "@/components/ui/button";
import { trackConversion, trackEvent } from "@/lib/analytics";
import { getUtmParams } from "@/lib/utm";

/**
 * Landing page for Cal.com booking confirmations.
 *
 * Configure each Cal.com event type's "Redirect URL on booking" to point here,
 * e.g. https://kinesiology-app.vercel.app/booking-confirmed?practice=kinesiology
 * Cal.com appends booking details as query params. We fire the Google Ads
 * conversion + a `book_session` event, then show a friendly confirmation.
 */
export default function BookingConfirmedPage() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const practice = params.get("practice") || params.get("event") || "kinesiology";
    trackEvent("book_session", { practice, ...getUtmParams() });
    trackConversion(undefined, 1, "AUD");
  }, []);

  return (
    <PublicShell
      pageTitle="You're booked in · Resonance Kinesiology"
      icon={CheckCircle2}
      title="You're booked in"
      description="Your session is confirmed. You'll receive a confirmation email with the details and a calendar invite shortly."
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button asChild className={publicPrimaryButton}>
          <Link to="/">Back to home</Link>
        </Button>
        <Button asChild variant="outline" className={publicSecondaryButton}>
          <Link to="/privacy">Privacy policy</Link>
        </Button>
      </div>
    </PublicShell>
  );
}
