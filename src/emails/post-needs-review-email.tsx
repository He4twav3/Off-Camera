import { EmailLayout, EmailHeading, EmailText, EmailButton } from "./components/email-layout";

// Sent to whoever the campaign names as its post reviewer (OnCamera's admin inbox or the brand).
export function PostNeedsReviewEmail({
  greeting,
  creatorName,
  jobTitle,
  postUrl,
  reviewUrl,
}: {
  greeting: string;
  creatorName: string;
  jobTitle: string;
  postUrl: string;
  reviewUrl: string;
}) {
  return (
    <EmailLayout preview={`A post needs your review: ${jobTitle}`}>
      <EmailHeading>A post is waiting for your review</EmailHeading>
      <EmailText>{greeting}</EmailText>
      <EmailText>
        <strong>{creatorName}</strong> added a post on <strong>{jobTitle}</strong>. Open it, check it is a
        real new video that follows the brief, then approve or deny it. It is not paid until it is approved.
      </EmailText>
      <EmailText>The post: {postUrl}</EmailText>
      <EmailButton href={reviewUrl}>Review the post</EmailButton>
    </EmailLayout>
  );
}
