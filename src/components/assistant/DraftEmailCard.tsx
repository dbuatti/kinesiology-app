import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { showError, showSuccess } from "@/utils/toast";
import { DraftEmail } from "@/types/assistant";
import { Mail, Send, Loader2, X, CheckCircle2 } from "lucide-react";

interface Props {
  draft: DraftEmail;
  onSent: () => void;
  onDiscard: () => void;
}

// The only place in the frontend that calls send-assistant-email — nothing else
// in this app ever dispatches an assistant-drafted email without this explicit click.
export default function DraftEmailCard({ draft, onSent, onDiscard }: Props) {
  const [to, setTo] = useState(draft.to || "");
  const [subject, setSubject] = useState(draft.subject || "");
  const [body, setBody] = useState(draft.body || "");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    if (!to || !subject || !body) {
      showError("Fill in recipient, subject, and body before sending.");
      return;
    }
    setIsSending(true);
    try {
      const { error } = await supabase.functions.invoke("send-assistant-email", {
        body: { to, subject, body, client_id: draft.client_id, appointment_id: draft.appointment_id },
      });
      if (error) throw error;
      showSuccess(`Email sent successfully to ${to}.`);
      setSent(true);
      // Keep showing preview for a moment, then clear
      setTimeout(() => {
        onSent();
      }, 1200);
    } catch (err: any) {
      showError(err.message || "Failed to send email.");
    } finally {
      setIsSending(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-xl bg-muted/50 p-4 space-y-3">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-primary-strong">
          <CheckCircle2 className="h-4 w-4" /> Email sent
        </p>
        <div className="space-y-2 text-[13px]">
          <div>
            <div className="text-[11px] text-muted-foreground">To</div>
            <div className="text-foreground break-all">{to}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Subject</div>
            <div className="text-foreground break-words">{subject}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Preview</div>
            <div className="text-[13px] leading-relaxed text-foreground whitespace-pre-wrap">
              {body}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-primary/5 p-4 space-y-3">
      <p className="flex items-center gap-2 text-[13px] font-semibold text-primary-strong">
        <Mail className="h-4 w-4" /> Draft — not sent yet
      </p>
      <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Recipient email" disabled={isSending} />
      <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" disabled={isSending} />
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} placeholder="Body" disabled={isSending} className="text-base md:text-[13px]" />
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" size="sm" onClick={onDiscard} disabled={isSending}>
          <X className="h-4 w-4 mr-1" /> Discard
        </Button>
        <Button size="sm" onClick={handleSend} disabled={isSending}>
          {isSending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
          Send email
        </Button>
      </div>
    </div>
  );
}
