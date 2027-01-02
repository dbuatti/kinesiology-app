import { usePageTitle } from "@/hooks/use-page-title";
import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Compass } from "lucide-react";

const NotFound = () => {
  usePageTitle("Page not found · Resonance");
  const location = useLocation();
  const { session, isPractitioner } = useAuth();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-card shadow-xs">
        <Compass size={28} strokeWidth={1.75} className="text-muted-foreground" />
      </div>

      <div className="mt-6 max-w-md space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
          Error 404
        </p>
        <h1 className="font-serif text-[26px] font-medium leading-[1.15] tracking-[-0.02em] text-foreground sm:text-[32px]">
          Page not found
        </h1>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Nothing lives at{" "}
          <code className="break-all rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
            {location.pathname}
          </code>
          .
        </p>
      </div>

      <Button asChild variant="outline" className="mt-6 h-9 gap-2 rounded-xl px-4 text-[13px] font-medium">
        <Link to="/">
          <ArrowLeft size={15} />
          {session && isPractitioner ? "Back to Today" : "Back to home"}
        </Link>
      </Button>
    </div>
  );
};

export default NotFound;
