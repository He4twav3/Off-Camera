import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CampaignView } from "@/components/app/CampaignView";
import { YourDeal } from "@/components/app/YourDeal";
import { creatorAgreementSections } from "@/lib/creator-agreement";
import { readCampaignGuide } from "@/lib/campaign-guide-store";
import { requireAdminMfa } from "@/lib/admin-mfa";
import { createClient } from "@/lib/supabase/server";
import { parsePayoutTerms } from "@/lib/payout-terms";
import { parsePostTerms } from "@/lib/post-terms";
import { ensureCampaignPreset } from "@/lib/apply-campaign-presets";
import { campaignHold } from "@/lib/campaign-holds";

export const metadata: Metadata = { title: "Creator view · Admin" };

/** The campaign exactly as a creator sees it, read-only. Runs as the signed-in admin, so the database's own rules apply. */
export default async function AdminCampaignPreviewPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  await requireAdminMfa(`/admin/jobs/${id}/preview`);
  await ensureCampaignPreset(id);
  const supabase = await createClient();
  const { data: job } = await supabase.from("jobs").select("*, niches(label)").eq("id", id).maybeSingle();
  if (!job) notFound();
  const postTerms = parsePostTerms(job.post_terms);
  const hold = job.status === "open" ? campaignHold(job) : null;
  const guide = await readCampaignGuide(job);
  // A creator on the campaign also sees "Your deal" and their agreement. Shown here with the first creator's numbers.
  const sample = postTerms?.rates ? Object.values(postTerms.rates)[0] : undefined;
  const sampleRate = sample?.basePerPost ?? postTerms?.basePerPost ?? 0;
  const sampleMax = sample?.maxVideos;
  const dealCommission = /mepersona/i.test(job.title)
    ? "30% of subscription revenue through your personal link for months 1 to 12, 20% for months 13 to 24 and 10% for months 25 to 36, paid to you directly by MePersona."
    : /getimg/i.test(job.title)
      ? "Up to 30% affiliate commission on subscriptions through your link, paid to you directly by getimg.ai on its own platform."
      : null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/30 bg-primary/10 px-4 py-2 sm:px-6">
        <p className="text-sm font-semibold text-foreground">How creators see it</p>
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/admin/jobs/${id}`} />}>
          Back to campaign
        </Button>
      </div>
      <CampaignView
        job={job}
        terms={parsePayoutTerms(job.payout_terms)}
        postTerms={postTerms}
        guide={guide}
        // A held campaign (lib/campaign-holds.ts) shows its reason in place of Apply, as creators see it.
        intro={hold ? hold.note : postTerms ? "Apply to get started: you can add posts as soon as you're on." : "Apply to get started."}
        cta={
          <Button size="lg" className="w-full" disabled>
            {hold ? hold.label : "Apply to this campaign"}
          </Button>
        }
        back={{ href: `/admin/jobs/${id}`, label: "← Campaign" }}
      />
      {postTerms && (
        <div className="mx-auto max-w-3xl px-4 pb-12 sm:px-6">
          <p className="mt-10 rounded-md bg-primary/10 px-3 py-2 text-sm font-semibold text-foreground">
            Admin preview: once a creator is on this campaign they also see the two blocks below, with their own numbers (here: the first creator&rsquo;s).
          </p>
          <YourDeal
            campaign={job.title}
            ratePerVideo={sampleRate}
            maxVideos={sampleMax}
            platforms={postTerms.platforms}
            keepPublicDays={postTerms.keepPublicDays}
            commission={dealCommission}
          />
          <section className="mt-8 rounded-xl border border-border/70 bg-card px-4 py-3 sm:px-5 sm:py-4">
            <h2 className="font-heading text-base font-semibold text-foreground">Your agreement for this campaign</h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
              {creatorAgreementSections({ campaign: job.title, ratePerVideo: sampleRate, maxVideos: sampleMax }).map((sec) => (
                <div key={sec.heading}>
                  <p className="font-semibold text-foreground">{sec.heading}</p>
                  {sec.lines.map((l) => (
                    <p key={l} className="mt-1">
                      {l}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
