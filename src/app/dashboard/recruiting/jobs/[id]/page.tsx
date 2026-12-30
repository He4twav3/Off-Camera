import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { ApplyForm } from "./ApplyForm";
import { CampaignView } from "@/components/app/CampaignView";
import { readCampaignGuide } from "@/lib/campaign-guide-store";
import { SubmitContent } from "./SubmitContent";
import { SubmitPost } from "@/components/app/SubmitPost";
import { termsFor, mainPlatformOf, parsePostTerms } from "@/lib/post-terms";
import type { VideoItem } from "@/components/app/VideosCard";
import { parsePayoutTerms } from "@/lib/payout-terms";
import { formatDate } from "@/lib/utils";
import { createAdminClient } from "@/lib/supabase/admin";
import { contractSections, contractStatus } from "@/lib/contract";
import { ContractReader } from "@/components/app/ContractReader";
import { CreatorAgreement } from "@/components/app/CreatorAgreement";
import { YourDeal } from "@/components/app/YourDeal";
import { CREATOR_AGREEMENT_VERSION, creatorAgreementSections } from "@/lib/creator-agreement";
import { campaignHold } from "@/lib/campaign-holds";
import { YourPosts } from "@/components/tracking/YourPosts";
import { postReviews, reviewedOf } from "@/lib/post-review";
import { ensureCampaignPreset } from "@/lib/apply-campaign-presets";
import { openProgramFor, programFor } from "@/lib/affiliate-programs";
import { AffiliateSection, OpenAffiliateSection } from "@/components/app/AffiliateSection";
import { creditProgramFor } from "@/lib/tool-credits";
import { requestFor } from "@/lib/tool-credits-store";
import { CreditsSection } from "@/components/app/CreditsSection";

const APPLICATION_LABELS: Record<string, string> = {
  pending: "Waiting to hear back",
  accepted: "Accepted",
  declined: "Not this time",
  withdrawn: "Withdrawn",
};

// Adding a post reads it from its platform before answering, which can take a while.
export const maxDuration = 60;

export default async function JobDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  // A signed-off setup for this campaign goes live the first time the page is opened.
  await ensureCampaignPreset(id);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/signup?next=/dashboard/recruiting/jobs/${id}`);
  }

  const { data: job } = await supabase
    .from("jobs")
    .select("*, niches(label)")
    .eq("id", id)
    .maybeSingle();

  if (!job) notFound();
  const terms = parsePayoutTerms(job.payout_terms);
  // A campaign whose contract pays per post (the Getimg kind) is tracked and paid post by post.
  const campaignTerms = parsePostTerms(job.post_terms);
  // Started now, read while the rest of the page loads.
  const guidePromise = readCampaignGuide(job);

  const { data: applicant } = await supabase
    .from("applicants")
    .select("*, niches(label)")
    .eq("user_id", user.id)
    .maybeSingle();

  // Existing application and assignment for this job, if any.
  const [
    { data: application },
    { data: assignment },
    { data: handles },
    { data: videos },
  ] = applicant
    ? await Promise.all([
        supabase
          .from("applications")
          .select("id, status, created_at")
          .eq("applicant_id", applicant.id)
          .eq("job_id", job.id)
          .maybeSingle(),
        supabase
          .from("assignments")
          .select("id, status, proof_url, assigned_at")
          .eq("applicant_id", applicant.id)
          .eq("job_id", job.id)
          .maybeSingle(),
        supabase
          .from("applicant_handles")
          .select("*")
          .eq("applicant_id", applicant.id)
          .order("is_primary", { ascending: false }),
        // The creator's own videos, to apply with (RLS: only their own rows).
        supabase
          .from("applicant_videos")
          .select("id, platform, url, title")
          .eq("applicant_id", applicant.id)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: null }, { data: null }, { data: null }, { data: null }];
  // On a campaign with pay agreed per creator, a creator on it sees and is paid their own rate.
  const postTerms = termsFor(campaignTerms, assignment?.id);

  // What the creator can do next, split the way the page uses it: `cta` is the one
  // button (shown top right), `notice` explains a state
  // in the left panel, and `below` is the longer form for campaigns that need one.
  const joinedUrl = `/dashboard/recruiting/jobs/${job.id}/join`;
  let intro = "Apply to get started: you can add posts as soon as you're on.";
  let cta: React.ReactNode = null;
  let notice: React.ReactNode = null;
  let below: React.ReactNode = null;

  if (!applicant) {
    intro = "Set up your profile to apply to this campaign.";
    cta = (
      <Button
        size="lg"
        className="w-full"
        nativeButton={false}
        render={<Link href="/dashboard/recruiting/profile-setup" />}
      >
        Set up my profile to apply
      </Button>
    );
  } else if (assignment && postTerms) {
    intro = "You're on this campaign. Add each post as you publish it.";
    const { data: myPosts } = await supabase
      .from("assignment_posts")
      .select("id, platform, url, state, author_verified, views, submitted_at, window_ends_at, reject_reason, last_error, views_counted_at")
      .eq("assignment_id", assignment.id);
    // Each post with where it stands (checking, being reviewed, approved), listed under "Add a post".
    const review = await postReviews((myPosts ?? []).map((p) => p.id));
    const yourPosts = (
      <YourPosts
        terms={postTerms}
        allHref={`/dashboard/recruiting/earnings/${assignment.id}?tab=posts`}
        posts={(myPosts ?? []).map((p) => ({
          id: p.id,
          platform: p.platform,
          url: p.url,
          state: p.state,
          authorVerified: p.author_verified,
          views: Number(p.views),
          submittedAt: p.submitted_at,
          windowEndsAt: p.window_ends_at,
          rejectReason: p.reject_reason,
          lastError: p.last_error,
          viewsCountedAt: p.views_counted_at,
          reviewed: reviewedOf(review, p.id),
        }))}
      />
    );
    const dealCommission = /mepersona/i.test(job.title)
      ? "30% of subscription revenue through your personal link for months 1 to 12, 20% for months 13 to 24 and 10% for months 25 to 36, paid to you directly by MePersona."
      : /getimg/i.test(job.title)
        ? "Up to 30% affiliate commission on subscriptions through your link, paid to you directly by getimg.ai on its own platform."
        : null;
    const yourDeal = (
      <YourDeal
        campaign={job.title}
        ratePerVideo={postTerms.basePerPost}
        maxVideos={postTerms.maxVideos}
        platforms={postTerms.platforms}
        keepPublicDays={postTerms.keepPublicDays}
        commission={dealCommission}
      />
    );
    below = (
      <>
        {yourDeal}
        {yourPosts}
      </>
    );
    // Once you're on a campaign whose brand has signed its contract, you can read all of it here.
    if (postTerms.contract && contractStatus(postTerms) === "signed") {
      const { data: accepted, error: acceptError } = await (
        createAdminClient() as unknown as {
          from: (n: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { accepted_at: string; contract_agreed_at: string | null } | null; error: unknown }> } } };
        }
      )
        .from("contract_acceptances")
        .select("accepted_at, contract_agreed_at")
        .eq("assignment_id", assignment.id)
        .maybeSingle();
      below = (
        <>
        {yourDeal}
        {yourPosts}
        <ContractReader
          brand={postTerms.contract.legalName}
          brandAgreedAt={postTerms.contract.agreedAt}
          creatorAgreedAt={accepted?.accepted_at ?? null}
          // Asked to agree until they have agreed to the brand's current version. Not asked when it can't be recorded yet.
          agree={
            !acceptError && (!accepted || accepted.contract_agreed_at !== postTerms.contract.agreedAt)
              ? { assignmentId: assignment.id, changed: Boolean(accepted) }
              : undefined
          }
          sections={contractSections({ campaign: job.title, agency: "OnCamera", terms: postTerms, brand: postTerms.contract })}
        />
        </>
      );
    }
    // No brand contract signed: the creator agrees to OnCameraUGC's own agreement for this campaign instead.
    if (!(postTerms.contract && contractStatus(postTerms) === "signed")) {
      const { data: agreed, error: agreedError } = await (
        createAdminClient() as unknown as {
          from: (n: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { accepted_at: string; contract_agreed_at: string | null } | null; error: unknown }> } } };
        }
      )
        .from("contract_acceptances")
        .select("accepted_at, contract_agreed_at")
        .eq("assignment_id", assignment.id)
        .maybeSingle();
      below = (
        <>
          {yourDeal}
          {yourPosts}
          <CreatorAgreement
            assignmentId={assignment.id}
            sections={creatorAgreementSections({ campaign: job.title, ratePerVideo: postTerms.basePerPost, maxVideos: postTerms.maxVideos })}
            agreedAt={agreed && agreed.contract_agreed_at === CREATOR_AGREEMENT_VERSION ? agreed.accepted_at : null}
            canAgree={!agreedError}
          />
        </>
      );
    }
    cta = (
      <SubmitPost
        assignmentId={assignment.id}
        mainPlatform={mainPlatformOf(
          postTerms,
          (myPosts ?? []).map((p) => ({
            state: p.state,
            authorVerified: p.author_verified,
            submittedAt: p.submitted_at,
            platform: p.platform,
          })),
        )}
        baseOnEveryPost={postTerms.repostsEarnBase}
      />
    );
  } else if (assignment) {
    intro = assignment.proof_url
      ? "Your post is in. You can send a different link if it changes."
      : "You're on this campaign. Post your video, then submit the link.";
    cta = (
      <SubmitContent
        assignmentId={assignment.id}
        platform={job.platform}
        currentProofUrl={assignment.proof_url}
        label={assignment.proof_url ? "Update my post" : "Submit content"}
      />
    );
  } else if (job.status === "open" && campaignHold(job)) {
    // Still shown, but taking no new creators (lib/campaign-holds.ts).
    const hold = campaignHold(job)!;
    intro = hold.note;
    cta = (
      <div className="flex flex-col gap-2">
        <Button size="lg" className="w-full" disabled>
          {hold.label}
        </Button>
        <Button size="sm" variant="ghost" className="w-full" nativeButton={false} render={<Link href="/dashboard/recruiting/jobs" />}>
          Browse other campaigns
        </Button>
      </div>
    );
  } else if (job.status !== "open") {
    intro = "This campaign isn't open any more.";
    cta = (
      <Button
        size="lg"
        variant="outline"
        className="w-full"
        nativeButton={false}
        render={<Link href="/dashboard/recruiting/jobs" />}
      >
        Browse campaigns
      </Button>
    );
  } else if (application && application.status !== "withdrawn") {
    intro = "You applied to this campaign.";
    notice = (
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={
              application.status === "accepted"
                ? "success"
                : application.status === "declined"
                  ? "error"
                  : "pending"
            }
          >
            {APPLICATION_LABELS[application.status]}
          </StatusBadge>
          <span className="text-sm text-muted-foreground">
            Sent {formatDate(application.created_at)}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {application.status === "pending"
            ? "You'll be admitted shortly."
            : application.status === "declined"
              ? "Not a fit for this one, but it doesn't affect future campaigns."
              : "Check your dashboard for the brief."}
        </p>
      </div>
    );
    cta = (
      <Button
        size="lg"
        variant="outline"
        className="w-full"
        nativeButton={false}
        render={<Link href="/dashboard/recruiting/jobs" />}
      >
        Browse more campaigns
      </Button>
    );
  } else if (!(handles ?? []).some((h) => h.verified_at)) {
    // Your views are counted on your own accounts, so one has to be connected first.
    intro = "Connect and verify one of your accounts first. Then come back to this page and press Apply: connecting an account does not apply for you.";
    cta = (
      <Button
        size="lg"
        className="w-full"
        nativeButton={false}
        render={<Link href="/dashboard/account/accounts" />}
      >
        Connect an account first
      </Button>
    );
  } else if (job.sample_required) {
    // Applying is one click: no waiting for profile approval and no sample video.
    // We admit creators by hand right after (accepting also approves the profile).
    intro = "Apply in one click and you'll be admitted shortly.";
    if (applicant.status === "rejected") {
      notice = (
        <div className="rounded-xl border border-border/70 bg-card p-4">
          <p className="font-semibold text-foreground">Your profile isn&apos;t eligible right now</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            If you think that&apos;s a mistake, get in touch and we&apos;ll take another look.
          </p>
        </div>
      );
    } else {
      cta = (
        <ApplyForm
          jobId={job.id}
          videos={(videos ?? []) as VideoItem[]}
        />
      );
    }
  } else if (!(handles ?? []).some((h) => h.verified_at)) {
    // Your views are counted on your own accounts, so one has to be connected first.
    intro = "Connect and verify one of your accounts first. Then come back to this page and press Apply: connecting an account does not apply for you.";
    cta = (
      <Button
        size="lg"
        className="w-full"
        nativeButton={false}
        render={<Link href="/dashboard/account/accounts" />}
      >
        Connect an account first
      </Button>
    );
  } else {
    cta = (
      <Button
        size="lg"
        className="w-full"
        nativeButton={false}
        render={<Link href={joinedUrl} />}
      >
        Apply to this campaign
      </Button>
    );
  }

  // A brand with an affiliate program shows it under the pay; the code itself is in Affiliates.
  const program = programFor(job);
  const openProgram = openProgramFor(job);
  // A brand that tops up creators' accounts by hand: creators on the campaign give their account email here.
  const credits = creditProgramFor(job);
  // Someone who has applied (and isn't declined or withdrawn) can already sign up for credits and the affiliate program.
  const applied = Boolean(assignment) || Boolean(application && application.status !== "withdrawn" && application.status !== "declined");
  const creditRequest = credits && applied && applicant ? await requestFor(credits.key, applicant.id) : null;

  return (
    <CampaignView
      job={job}
      terms={terms}
      postTerms={postTerms}
      affiliate={
        program || openProgram || credits ? (
          <>
            {program && <AffiliateSection program={program} joined={Boolean(assignment)} />}
            {openProgram && <OpenAffiliateSection program={openProgram} joined={applied} />}
            {credits && <CreditsSection program={credits} jobId={job.id} joined={applied} request={creditRequest} defaultEmail={applicant?.email ?? ""} />}
          </>
        ) : null
      }
      guide={await guidePromise}
      intro={intro}
      cta={cta}
      notice={notice}
      below={below}
    />
  );
}
