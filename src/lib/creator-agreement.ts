/**
 * The creator's own agreement with OnCameraUGC for one campaign, written from the terms we actually agreed with
 * creators (rate per video, caps, pay timing, no usage rights). A DRAFT: a lawyer must review it before it is relied on.
 * Pure (no server imports). `CREATOR_AGREEMENT_VERSION` is stored with each acceptance; change it when the text changes.
 */
import type { ContractSection } from "@/lib/contract";

export const CREATOR_AGREEMENT_VERSION = "2026-12-02T00:00:00.000Z";

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** How the creator's commission works for the campaigns we run today; blank for others. */
function commissionLines(campaign: string): string[] {
  const c = campaign.toLowerCase();
  if (c.includes("mepersona"))
    return [
      "If you have a MePersona partner link: 30% of the subscription revenue through your link for months 1 to 12, 20% for months 13 to 24 and 10% for months 25 to 36. MePersona pays it to you directly, not us.",
    ];
  if (c.includes("getimg"))
    return [
      "If you have a getimg.ai affiliate link: up to 30% affiliate commission on subscriptions through your link. getimg.ai pays it to you directly through its own platform, not us.",
    ];
  return [];
}

export function creatorAgreementSections(input: { campaign: string; ratePerVideo: number; maxVideos?: number }): ContractSection[] {
  const rate = input.ratePerVideo > 0 ? `${usd(input.ratePerVideo)} per video` : "the rate we agreed with you";
  return [
    {
      heading: "1. Who this is between",
      lines: [
        `OnCameraUGC ("we") and you, the creator. You are an independent contractor, not an employee or agent of OnCameraUGC or the brand. You use your own accounts and equipment and you are responsible for your own tax.`,
      ],
    },
    {
      heading: `2. This campaign: ${input.campaign}`,
      lines: [
        `Pay: ${rate}${input.maxVideos ? `, for up to ${input.maxVideos} videos` : ""}. ${input.maxVideos ? "That is a maximum" : 'The number of videos is the maximum stated in the offer we sent you ("up to N videos"). A maximum'} is not a promise that we will use all of them.`,
        "You post on your own accounts, on the platforms named on the campaign page.",
        ...commissionLines(input.campaign),
        "We do not promise any number of views, sign-ups or earnings.",
        "This is a first round to see how the content performs. If it goes well we hope to work together long term, on terms agreed separately. Nothing here promises further work.",
      ],
    },
    {
      heading: "3. The content",
      lines: [
        "Real, original UGC made by you. No AI-generated videos, avatars or personas.",
        "You have the rights to everything in it (music, footage, other people).",
        "Follow the brief and make it in your own voice. Hooks and examples are provided.",
        "Label each paid post with the platform's paid-partnership label or #ad at the start of the caption.",
        "Keep each post public for 90 days. Do not buy followers, views or engagement.",
      ],
    },
    {
      heading: "4. Payment",
      lines: [
        "Each video is paid by the end of 30 days after you post it. Each video has its own 30-day clock, starting the day it goes live. A video is paid once it is live and verified (link submitted on the campaign page, accounts verified).",
        "The brand funds the payment. We pay you when the brand pays us. If the brand pays late, you are paid when we receive the money, and we will tell you.",
        "Your earnings appear on the platform. You withdraw them by requesting a withdrawal with a payout email; Wise collects your bank details, and we never store them. Withdrawals can be held briefly for security checks.",
        "You are responsible for tax on what you earn and for giving us the details we need to pay you.",
      ],
    },
    {
      heading: "5. Rights to your content",
      lines: [
        "You keep all rights to your videos. This agreement gives neither the brand nor us any usage rights: no right to repost, edit or run your video as an ad. Any such use needs a separate written agreement with you.",
        "You allow us only to show a link to your post and its results on the platform, to track views and pay you.",
        "There is no exclusivity: you can work with other brands, including similar tools.",
      ],
    },
    {
      heading: "6. Approval, confidentiality and ending",
      lines: [
        "We or the brand may ask for reasonable changes to meet the brief. A video that doesn't meet the brief after a fair chance to fix it may not be paid.",
        "Don't share briefs or brand details marked confidential.",
        "Either side may end this at any time. Videos already approved stay payable. We may remove a creator who breaks this agreement or the Terms of Service.",
      ],
    },
    {
      heading: "7. Law",
      lines: ["This agreement is governed by the laws of North Macedonia. The Terms of Service apply as well."],
    },
  ];
}
