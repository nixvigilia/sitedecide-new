import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy — SiteDecide",
  description:
    "How SiteDecide collects, uses, and shares information when you use the location intelligence platform.",
  alternates: { canonical: "https://sitedecide.com/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <section className="flex flex-col gap-3">
        <p>
          This policy describes how SiteDecide handles information when you
          visit sitedecide.com, join the launch list, or use an account. It
          should be read with the <Link href="/terms">Terms of Use</Link>.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Information we collect</h2>
        <p>Depending on what you use, we collect:</p>
        <ul>
          <li>
            <span className="font-medium text-primary">Account details.</span>{" "}
            Email address, password (stored by our authentication provider, not
            in plain text by the application), name, and profile image if you
            sign in with a provider that supplies one. You may also set a
            country code that narrows place search.
          </li>
          <li>
            <span className="font-medium text-primary">
              Chats and analyses.
            </span>{" "}
            Messages you send, model replies, tool results, votes on messages,
            map pins, place names, coordinates, business category, and saved
            location analyses.
          </li>
          <li>
            <span className="font-medium text-primary">Launch list.</span> The
            email address you submit on the homepage, and the fact that you
            asked to be notified.
          </li>
          <li>
            <span className="font-medium text-primary">
              Technical information.
            </span>{" "}
            Session cookies that keep you signed in, and standard server logs
            such as IP address, browser type, and the pages requested, used to
            operate and protect the service.
          </li>
        </ul>
        <p>
          We do not ask you to put payment card numbers, government ID numbers,
          or health information into the product. Please do not include those
          in a chat.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>How we use information</h2>
        <ul>
          <li>create and secure your account</li>
          <li>
            run maps, place search, travel-time estimates, and AI chat, and
            save analyses you choose to keep
          </li>
          <li>send launch and early-access email if you asked for it</li>
          <li>diagnose errors, prevent abuse, and improve the service</li>
          <li>comply with law and enforce our terms</li>
        </ul>
        <p>
          We do not sell your personal information. We do not use your chats to
          train SiteDecide’s own models. Third-party model providers process
          prompts under their own policies; we send them only what is needed to
          answer a request.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Who we share information with</h2>
        <p>
          We share information with service providers that process it on our
          behalf:
        </p>
        <ul>
          <li>
            <span className="font-medium text-primary">Supabase</span> for
            authentication and the application database
          </li>
          <li>
            <span className="font-medium text-primary">Mapbox</span> for maps,
            geocoding, and isochrones. Map searches and coordinates are sent to
            Mapbox when you use those features.
          </li>
          <li>
            <span className="font-medium text-primary">
              OpenAI, NeuralWatt, or DeepSeek
            </span>{" "}
            depending on the configured AI and web-search providers. A chat
            can include your prompt, recent conversation, and location context
            the assistant needs.
          </li>
          <li>
            <span className="font-medium text-primary">Resend</span> to deliver
            launch-notification email to our team and, when we write back, to
            you
          </li>
          <li>
            <span className="font-medium text-primary">Google Analytics</span>{" "}
            for site usage measurement
          </li>
          <li>
            <span className="font-medium text-primary">Vercel</span> to host
            the application
          </li>
        </ul>
        <p>
          We may also disclose information if the law requires it, or to
          protect SiteDecide, our users, or the public from harm. If the
          service is transferred as part of a reorganization, information may
          transfer with it, still subject to this policy.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Cookies</h2>
        <p>
          We use cookies that are required to keep an authenticated session.
          We also use Google Analytics to measure how the site is used, such
          as pages visited and general device information. Google may set
          cookies for that measurement. We do not use advertising cookies.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Retention</h2>
        <p>
          Account content stays until you delete it or ask us to delete your
          account, unless we need to keep a record to meet a legal duty,
          resolve a dispute, or prevent abuse. Launch-list emails are kept
          until we have finished launch notices or you ask to be removed.
          Server logs are kept only as long as needed for security and
          operations.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Your choices</h2>
        <p>
          You can update profile details available in the product, stop using
          the service, and email{" "}
          <a href="mailto:hello@sitedecide.com">hello@sitedecide.com</a> to ask
          us to delete your account or remove a launch-list address. We may
          need to confirm that the request comes from you. Some records may
          remain in backups for a limited time.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Children</h2>
        <p>
          SiteDecide is meant for people who are evaluating business locations.
          It is not directed at children under 16, and we do not knowingly
          collect their personal information.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>International processing</h2>
        <p>
          We and our providers may process information in countries other than
          yours, including the United States, where data-protection laws may
          differ. We use these providers to run the service you request.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Security</h2>
        <p>
          We use access controls, encrypted connections, and a hosted database
          with row-level security for tenant data. No method of transmission or
          storage is perfectly secure.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Changes</h2>
        <p>
          We will post updates on this page and change the date above. If a
          change materially affects how we use account information, we will
          provide a more prominent notice when we have a way to reach you.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Contact</h2>
        <p>
          Privacy questions and deletion requests:{" "}
          <a href="mailto:hello@sitedecide.com">hello@sitedecide.com</a>.
        </p>
      </section>
    </LegalPage>
  );
}
