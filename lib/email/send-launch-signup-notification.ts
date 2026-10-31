import { Resend } from "resend";

const NOTIFY_TO_EMAIL = process.env.NOTIFY_TO_EMAIL ?? "hello@sitedecide.com";
const NOTIFY_FROM_EMAIL =
  process.env.NOTIFY_FROM_EMAIL ?? "SiteDecide <onboarding@resend.dev>";

export async function sendLaunchSignupNotification(subscriberEmail: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const resend = new Resend(apiKey);
  const signedUpAt = new Date().toISOString();

  const { error } = await resend.emails.send({
    from: NOTIFY_FROM_EMAIL,
    to: [NOTIFY_TO_EMAIL],
    subject: "New SiteDecide launch waitlist signup",
    text: [
      "Someone requested launch notification for SiteDecide.",
      "",
      `Email: ${subscriberEmail}`,
      `Signed up at: ${signedUpAt}`,
    ].join("\n"),
    replyTo: subscriberEmail,
  });

  if (error) {
    throw new Error(error.message);
  }
}
