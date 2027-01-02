import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { usePageTitle } from "@/hooks/use-page-title";
import { cn } from "@/lib/utils";

/** The website's navy pill — the one primary action on a client-facing page. */
export const publicPrimaryButton =
  "h-12 rounded-full bg-brand px-6 text-[15px] font-medium text-white hover:bg-brand hover:brightness-125 dark:text-background";

export const publicSecondaryButton =
  "h-12 rounded-full border border-border bg-transparent px-6 text-[15px] font-medium text-foreground hover:bg-muted";

/**
 * Frame for the small client-facing pages (sign-in, payment received, intake
 * look-up, student profile), so they all read as the same practice as the
 * landing page: logo, serif title, warm website surface.
 */
export function PublicShell({
  pageTitle,
  wordmark,
  icon: Icon,
  title,
  description,
  children,
  align = "center",
  homeLink = true,
}: {
  /** Browser-tab title. */
  pageTitle: string;
  /** Logo text; defaults to Resonance Kinesiology. */
  wordmark?: string;
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** "start" for longer forms, which read better left-aligned. */
  align?: "center" | "start";
  homeLink?: boolean;
}) {
  usePageTitle(pageTitle);
  const logo = <BrandLogo className="text-[17px]" wordmark={wordmark} />;
  const centered = align === "center";

  return (
    <div className="landing flex min-h-[100dvh] flex-col bg-background px-5 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)] text-foreground sm:px-8">
      <header className="flex justify-center">
        {homeLink ? (
          <Link to="/" className="rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25">
            {logo}
          </Link>
        ) : (
          logo
        )}
      </header>

      <main className={cn("mx-auto flex w-full flex-1 flex-col justify-center py-10", centered ? "max-w-sm text-center" : "max-w-lg")}>
        {Icon && (
          <div className={cn("mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand", centered && "mx-auto")}>
            <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
          </div>
        )}
        <h1 className="font-serif text-[26px] font-medium leading-[1.15] tracking-[-0.02em] sm:text-[32px]">{title}</h1>
        {description && <div className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{description}</div>}
        {children && <div className="mt-8">{children}</div>}
      </main>
    </div>
  );
}

export default PublicShell;
