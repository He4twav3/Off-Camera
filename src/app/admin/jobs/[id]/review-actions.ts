"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminGuard } from "@/lib/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { parsePostTerms } from "@/lib/post-terms";
import { sendPostNeedsReviewEmail } from "@/lib/email/notifications";

const schema = z.object({ job_id: z.string().uuid() });

/** Emails the reviewer named on the campaign about every verified post still waiting for approval. */
export async function remindReviewerAction(formData: FormData): Promise<void> {
  const parsed = schema.safeParse({ job_id: formData.get("job_id") });
  if (!parsed.success || (await adminGuard())) return;
  const db = createAdminClient();
  const { data: job } = await db
    .from("jobs")
    .select("id, title, post_terms, brand_accounts(user_id, contact_name)")
    .eq("id", parsed.data.job_id)
    .maybeSingle();
  const terms = parsePostTerms(job?.post_terms);
  if (!job || !terms) return;

  const { data: rows } = await db
    .from("assignment_posts")
    .select("id, url, assignment_id, reviewed_at, assignments!inner(job_id, applicants(name))" as never)
    .eq("assignments.job_id" as never, job.id)
    .eq("author_verified", true)
    .neq("state", "rejected");
  const waiting = ((rows ?? []) as unknown as {
    url: string;
    assignment_id: string;
    reviewed_at: string | null;
    assignments: { applicants: { name: string } | null } | null;
  }[]).filter((r) => !r.reviewed_at);
  if (waiting.length === 0) return;

  const brand = job.brand_accounts;
  const brandEmail =
    terms.reviewer === "brand" && brand?.user_id
      ? ((await db.auth.admin.getUserById(brand.user_id)).data.user?.email ?? null)
      : null;
  for (const w of waiting) {
    await sendPostNeedsReviewEmail({
      reviewer: terms.reviewer,
      creatorName: w.assignments?.applicants?.name ?? "A creator",
      jobTitle: job.title,
      postUrl: w.url,
      assignmentId: w.assignment_id,
      brandEmail,
      brandContact: brand?.contact_name ?? null,
    });
  }
  revalidatePath(`/admin/jobs/${job.id}`);
}
