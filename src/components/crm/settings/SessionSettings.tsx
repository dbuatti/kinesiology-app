import { PanelsTopLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import SessionPreferencesControls from "./SessionPreferencesControls";

/** Settings → Appearance card for the session page layout and Preliminary tabs. */
const SessionSettings = () => (
  <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
    <CardHeader className="p-8 pb-4">
      <CardTitle className="flex items-center gap-3 text-xl font-semibold">
        <PanelsTopLeft size={22} className="text-primary" /> Session page
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-4 p-8 pt-0">
      <p className="text-xs font-medium text-muted-foreground">
        How the appointment page is laid out, and whether Preliminary shows its original assessment tabs.
      </p>
      <SessionPreferencesControls />
    </CardContent>
  </Card>
);

export default SessionSettings;
