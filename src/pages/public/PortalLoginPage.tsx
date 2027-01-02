import { useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PublicShell, publicPrimaryButton, publicSecondaryButton } from "@/components/layout/PublicShell";
import { cn } from "@/lib/utils";
import { showError } from "@/utils/toast";
import NoIndex from "@/components/shared/NoIndex";
import { Loader2, Mail, CheckCircle2 } from "lucide-react";

export default function PortalLoginPage() {
  const { session, isPractitioner } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The practitioner's own account is not a client — send it back to the CRM
  // instead of into a portal with nothing in it. While the check is still in
  // flight, wait rather than bouncing the practitioner into the portal.
  if (session && isPractitioner === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (session) return <Navigate to={isPractitioner ? "/" : "/portal"} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("That doesn't look like an email address — please check it.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/portal` },
      });
      if (error) throw error;
      setSent(true);
    } catch (err: any) {
      const message = err?.message || "Couldn't send the login link.";
      setError(message);
      showError(message);
    } finally {
      setLoading(false);
    }
  };

  // Pre-auth, so who's logging in isn't known yet — but which DOMAIN they
  // arrived on is, and that's enough to avoid a voice/piano student seeing
  // "Resonance Kinesiology" as the very first thing on the page.
  const isStudio = window.location.hostname === "studio.danielebuatti.com";

  return (
    <PublicShell
      pageTitle={`Client portal · ${isStudio ? "Voice Studio" : "Resonance Kinesiology"}`}
      wordmark={isStudio ? "Voice Studio — Daniele Buatti" : undefined}
      homeLink={!isStudio}
      icon={sent ? CheckCircle2 : Mail}
      title={sent ? "Check your inbox" : "Client portal"}
      description={
        sent ? (
          <span role="status">
            We've sent a login link to <span className="break-words font-medium text-foreground">{email}</span>. Open it to
            enter your portal — no password needed.
          </span>
        ) : (
          "See your sessions, book your next one, or send a message."
        )
      }
    >
      <NoIndex />
      {sent ? (
        <Button variant="outline" className={publicSecondaryButton} onClick={() => setSent(false)}>
          Use a different email
        </Button>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div className="space-y-2">
            <label htmlFor="portal-email" className="text-[13px] font-medium text-foreground">
              Your email
            </label>
            <Input
              id="portal-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
              aria-invalid={!!error}
              aria-describedby={error ? "portal-email-error" : "portal-email-hint"}
              className="h-12 rounded-xl text-[16px]"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              required
              disabled={loading}
            />
            {error && (
              <p id="portal-email-error" role="alert" className="text-[13px] font-medium text-destructive-strong">
                {error}
              </p>
            )}
          </div>
          <Button type="submit" disabled={loading} className={cn(publicPrimaryButton, "w-full")}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send me a login link
          </Button>
          <p id="portal-email-hint" className="text-center text-[13px] leading-relaxed text-muted-foreground">
            Use the email you booked with. There's no account to set up.
          </p>
        </form>
      )}
    </PublicShell>
  );
}
