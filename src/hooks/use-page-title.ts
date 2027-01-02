import { useEffect } from "react";

/** Browser-tab title for pages outside MainLayout (which sets its own). */
export function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
