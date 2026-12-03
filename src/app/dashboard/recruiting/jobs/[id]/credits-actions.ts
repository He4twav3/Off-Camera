"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { creditProgramFor, normalizeEmail } from "@/lib/tool-credits";
import { saveRequest } from "@/lib/tool-credits-store";

export type CreditsState = { error?: string; success?: string; value?: string };

/** A creator on the campaign gives the email of their account on the brand's site, for the brand to add credits to. */
export async function saveCreditsEmailAction(_prev: CreditsState, formData: FormData): Promise<CreditsState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again, then try once more." };
  const { data: applicant } = await supabase.from("applicants").select("id, name, email").eq("user_id", user.id).maybeSingle();
  if (!applicant) return { error: "Set up your profile first." };

  const jobId = String(formData.get("job") ?? "");
  const typed = String(formData.get("email") ?? "");
  // Only a creator on the campaign or one who has applied to it (RLS: their own rows) can ask for its credits.
  const { data: assignment } = await supabase
    .from("assignments")
    .select("id, jobs(id, title, about)")
    .eq("applicant_id", applicant.id)
    .eq("job_id", jobId)
    .maybeSingle();
  let job = assignment?.jobs ?? null;
  if (!job) {
    const { data: application } = await supabase
      .from("applications")
      .select("status, jobs(id, title, about)")
      .eq("applicant_id", applicant.id)
      .eq("job_id", jobId)
      .maybeSingle();
    if (application && application.status !== "withdrawn" && application.status !== "declined") job = application.jobs ?? null;
  }
  const program = job ? creditProgramFor(job) : null;
  if (!program) return { error: "You can add this once you've applied to the campaign.", value: typed };

  const toolEmail = normalizeEmail(typed);
  if (!toolEmail) return { error: `Enter the email you signed up to ${program.brand} with.`, value: typed };
  const ok = await saveRequest(program, {
    applicantId: applicant.id,
    name: applicant.name,
    email: applicant.email,
    toolEmail,
    submittedAt: new Date().toISOString(),
  });
  if (!ok) return { error: "Couldn't save it. Please try again.", value: typed };
  revalidatePath(`/dashboard/recruiting/jobs/${jobId}`);
  // "Continue to getimg.ai": the email is saved first, then the creator goes to the brand's sign-up page.
  if (formData.get("go") === "1") redirect(program.signupUrl);
  return { success: `Saved. Use this same email on ${program.brand}.`, value: toolEmail };
}
