"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useDialogOpen } from "@/website/components/use-dialog";
import { reportReasons } from "@/lib/sample";
import { SelectField } from "@/website/components/profile-form";
import { useToast } from "@/website/components/toast";
import { useStore } from "@/lib/store";

export function ReportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useDialogOpen(open);
  const router = useRouter();
  const { toast } = useToast();
  const { state, reportAndLeave } = useStore();
  const [reason, setReason] = useState<(typeof reportReasons)[number]>(reportReasons[0]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, note, phase: state.night.phase, roomId: state.night.roomId }),
      });
      const data = (await res.json().catch(() => ({}))) as { accepted?: boolean; error?: string };
      if (!res.ok || !data.accepted) {
        setSubmitError(data.error || "Report was not saved. Please try again.");
        return;
      }
      dialogRef.current?.close();
      reportAndLeave(reason, note);
      toast({ title: "Report submitted", description: "Thank you for helping keep Same Page safe.", tone: "info" });
      onClose();
      router.push("/reveal");
    } catch {
      setSubmitError("Report was not saved. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="dialog" aria-labelledby="report-title" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        <h2 id="report-title">Report this room</h2>
        <p>The conversation ends immediately and no name is revealed. A moderator sees the reason.</p>
        {submitError ? <p className="note error" role="alert">{submitError}</p> : null}
        <div className="field">
          <label htmlFor="reason">Reason</label>
          <SelectField
            id="reason"
            value={reason}
            onChange={(v) => setReason(v as (typeof reportReasons)[number])}
            options={reportReasons}
            placeholder="Choose a reason"
          />
        </div>
        <div className="field">
          <label htmlFor="note">What happened</label>
          <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <div className="actions">
          <button className="btn" type="submit" disabled={submitting} aria-busy={submitting || undefined}>
            {submitting ? "Sending…" : "Send report and leave"}
          </button>
          <button className="btn-ghost" type="button" onClick={() => dialogRef.current?.close()}>
            Stay
          </button>
        </div>
      </form>
    </dialog>
  );
}
