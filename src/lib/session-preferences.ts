// Per-device session page preferences.
//
// Two session layouts exist side by side:
//   onepager — the v3 one-page PEACE scroll with its own left rail (default)
//   classic  — the original step-by-step session page, kept at
//              /appointments/:id/classic and selectable in Settings → Appearance
//
// Preliminary also has two assessment tabs (Primitive Reflexes and Cranial
// Nerves) that are now covered by Quick assess. They stay hidden by default
// and can be brought back with a switch, since the original assessments were
// not retired.
import { useCallback, useEffect, useState } from "react";

const VERSION_KEY = "rk_session_page_version";
const LEGACY_PRELIM_TABS_KEY = "rk_show_legacy_prelim_tabs";
const CHANGE_EVENT = "rk_session_prefs_change";

export type SessionPageVersion = "onepager" | "classic";

export function getSessionPageVersion(): SessionPageVersion {
  try {
    return localStorage.getItem(VERSION_KEY) === "classic" ? "classic" : "onepager";
  } catch {
    return "onepager";
  }
}

export function setSessionPageVersion(version: SessionPageVersion) {
  try {
    localStorage.setItem(VERSION_KEY, version);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getShowLegacyPrelimTabs(): boolean {
  try {
    return localStorage.getItem(LEGACY_PRELIM_TABS_KEY) === "true";
  } catch {
    return false;
  }
}

export function setShowLegacyPrelimTabs(on: boolean) {
  try {
    localStorage.setItem(LEGACY_PRELIM_TABS_KEY, String(on));
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useSessionPreferences() {
  const [version, setVersionState] = useState<SessionPageVersion>(getSessionPageVersion);
  const [showLegacyTabs, setShowLegacyState] = useState<boolean>(getShowLegacyPrelimTabs);

  useEffect(() => {
    const sync = () => {
      setVersionState(getSessionPageVersion());
      setShowLegacyState(getShowLegacyPrelimTabs());
    };
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setVersion = useCallback((next: SessionPageVersion) => {
    setSessionPageVersion(next);
    setVersionState(next);
  }, []);

  const setShowLegacyTabs = useCallback((on: boolean) => {
    setShowLegacyPrelimTabs(on);
    setShowLegacyState(on);
  }, []);

  return { version, setVersion, showLegacyTabs, setShowLegacyTabs };
}
