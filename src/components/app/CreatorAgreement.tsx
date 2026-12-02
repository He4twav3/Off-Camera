"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { agreeToCreatorAgreementAction, type ApplyState } from "@/app/dashboard/recruiting/jobs/[id]/actions";
import type { ContractSection } from "@/lib/contract";
import { formatDate } from "@/lib/utils";

function Go() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="cursor-pointer rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
      {pending ? "Saving…" : "I agree"}
    </button>
  );
}

/** The creator's own agreement with OnCameraUGC for this campaign: read it, then agree. Open until they have agreed. */
export function CreatorAgreement({
  assignmentId,
  sections,
  agreedAt,
  canAgree,
}: {
  assignmentId: string;
  sections: ContractSection[];
  agreedAt: string | null;
  /** False when the acceptance can't be recorded yet (so we don't ask). */
  canAgree: boolean;
}) {
  const [state, action] = useActionState<ApplyState, FormData>(agreeToCreatorAgreementAction, {});
  const needs = canAgree && !agreedAt && !state.success;
  return (
    <details open={needs} className="mt-8 rounded-xl border border-border/70 bg-card px-4 py-3 sm:px-5 sm:py-4">
      <summary className="cursor-pointer font-heading text-base font-semibold text-foreground">Your agreement for this campaign</summary>
      {agreedAt && <p className="mt-2 text-sm text-muted-foreground">You agreed on {formatDate(agreedAt)}.</p>}
      {state.success && <p className="mt-2 text-sm font-semibold text-emerald-400">{state.success}</p>}
      {needs && (
        <form action={action} className="mt-3 flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <input type="hidden" name="assignment_id" value={assignmentId} />
          <p className="text-sm text-foreground">Read the agreement below, then agree to it.</p>
          <div className="flex items-center gap-3">
            <Go />
            {state.error && <span className="text-xs font-semibold text-destructive">{state.error}</span>}
          </div>
        </form>
      )}
      <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
        {sections.map((s) => (
          <div key={s.heading}>
            <p className="font-semibold text-foreground">{s.heading}</p>
            {s.lines.map((l) => (
              <p key={l} className="mt-1">
                {l}
              </p>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}
