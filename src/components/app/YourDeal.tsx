const PLATFORM_LABEL: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube_shorts: "YouTube Shorts",
  x: "X",
};

const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: Math.round(n * 100) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Everything about the creator's own deal on this campaign, in one place, once they are on it. */
export function YourDeal({
  campaign,
  ratePerVideo,
  maxVideos,
  platforms,
  keepPublicDays,
  commission,
}: {
  campaign: string;
  ratePerVideo: number;
  maxVideos?: number;
  platforms: string[];
  keepPublicDays: number;
  commission: string | null;
}) {
  const rows: [string, string][] = [
    ["Your pay", ratePerVideo > 0 ? `${usd(ratePerVideo)} per video` : "Being set up. We will confirm it with you."],
    [
      "Number of videos",
      maxVideos ? `Up to ${maxVideos} videos for this first round` : "As agreed with you. It is a maximum, not a promise.",
    ],
    ...(commission ? ([["Commission", commission]] as [string, string][]) : []),
    [
      "When you are paid",
      "You are paid every 30 days, for the videos you posted in that period, once they are live and verified. The brand funds it and we pay you when the brand pays us.",
    ],
    [
      "How you get it",
      "Your earnings show on your Earnings page. Request a withdrawal with a payout email and Wise sends you a link for your bank details.",
    ],
    ["Where you post", `${platforms.map((p) => PLATFORM_LABEL[p] ?? p).join(", ")}, on your own account.`],
    ["Keep it public", keepPublicDays > 0 ? `${keepPublicDays} days after posting` : "No minimum"],
    ["Your content", "UGC made by you, no AI videos. You keep all rights to your videos, and there is no exclusivity."],
    ["First round", "This is a first round to see how it performs. If it goes well we hope to work together long term."],
  ];
  return (
    <section className="mt-8 rounded-xl border border-primary/40 bg-primary/5 px-4 py-4 sm:px-5">
      <h2 className="font-heading text-lg font-semibold text-foreground">Your deal on {campaign}</h2>
      <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[170px_1fr]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-semibold text-foreground">{k}</dt>
            <dd className="text-muted-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
