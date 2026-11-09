import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of Use — SiteDecide",
  description:
    "Terms that govern use of SiteDecide, a business location intelligence platform.",
  alternates: { canonical: "https://sitedecide.com/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use">
      <section className="flex flex-col gap-3">
        <p>
          These terms govern your use of SiteDecide, the website at
          sitedecide.com, and related accounts, maps, chats, and location
          analyses (the “service”). SiteDecide helps people evaluate potential
          commercial locations with maps, geographic data, and AI-assisted
          commentary. By using the service, including the launch notification
          form or an account, you agree to these terms and the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
        <p>
          The service is in active development. Features, data sources, and
          availability can change, and some parts of the product may be
          incomplete or unavailable.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>The service is informational</h2>
        <p>
          SiteDecide provides general location information and commentary. It
          is not legal, financial, real-estate, zoning, engineering, or other
          professional advice, and it is not a guarantee that a site will
          succeed. Maps, demographics, competitor results, travel-time
          estimates, and AI replies can be incomplete, outdated, or wrong. You
          are responsible for verifying anything you rely on before signing a
          lease, buying property, investing, or opening a business.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Accounts</h2>
        <p>
          You need an account for chats and saved analyses. Provide accurate
          information and keep your sign-in credentials confidential. You are
          responsible for activity under your account. We may refuse, suspend,
          or close an account that violates these terms or that we reasonably
          believe is being misused.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Your content</h2>
        <p>
          You keep ownership of the prompts, messages, place names, and other
          content you submit. You grant SiteDecide a license to host, store,
          process, and display that content so we can operate the service for
          you, including sending relevant portions to the map and AI providers
          described in the Privacy Policy.
        </p>
        <p>
          Do not submit content you do not have the right to use, or content
          that includes another person’s secrets or sensitive personal
          information you are not allowed to share.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>break the law or infringe someone else’s rights</li>
          <li>
            probe, scrape, overload, or attempt to gain unauthorized access to
            the service, other accounts, or our providers
          </li>
          <li>
            reverse engineer the service except where the law expressly allows
            it
          </li>
          <li>
            use the service to generate or distribute malware, fraud, or
            deceptive content
          </li>
          <li>
            misrepresent AI output as a professional opinion or as verified
            fact
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2>AI features</h2>
        <p>
          Chat replies are produced by third-party language models. They can
          invent details, omit sources, or misread a location. Tool results
          shown in a chat, such as a map search, are separate from the model’s
          prose and can still be wrong. Treat every answer as a starting point.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Third-party services</h2>
        <p>
          Maps, search, email delivery, authentication, and AI inference are
          provided by other companies under their own terms. Those services can
          fail or change independently of SiteDecide. A link to another site
          does not mean we endorse it.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Our intellectual property</h2>
        <p>
          SiteDecide, its name, logo, and the software and design of the
          service are owned by SiteDecide or its licensors. These terms do not
          give you any right in those materials beyond using the service as
          offered.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Launch notifications</h2>
        <p>
          If you submit an email on the homepage, we use it only to tell you
          about SiteDecide’s launch and early access. You can ask us to stop
          by emailing{" "}
          <a href="mailto:hello@sitedecide.com">hello@sitedecide.com</a>.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Disclaimers</h2>
        <p>
          The service is provided “as is” and “as available.” To the fullest
          extent allowed by law, SiteDecide disclaims warranties of
          merchantability, fitness for a particular purpose, accuracy, and
          non-infringement. We do not warrant that the service will be
          uninterrupted, secure, or error-free.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Limitation of liability</h2>
        <p>
          To the fullest extent allowed by law, SiteDecide is not liable for
          indirect, incidental, special, consequential, or lost-profit damages,
          or for business decisions you make using the service. Our total
          liability for a claim arising out of the service is limited to the
          greater of the amount you paid us for the service in the twelve
          months before the claim, or one hundred U.S. dollars, if you have not
          paid us. Some jurisdictions do not allow these limits; in those
          places, the limits apply only as far as the law permits.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Changes and ending use</h2>
        <p>
          We may update these terms by posting a new version on this page and
          changing the date above. If you keep using the service after an
          update, the new terms apply. You may stop using the service at any
          time. We may suspend or discontinue the service, or any part of it.
        </p>
        <p>
          If a provision of these terms is unenforceable, the remaining
          provisions stay in effect.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2>Contact</h2>
        <p>
          Questions about these terms:{" "}
          <a href="mailto:hello@sitedecide.com">hello@sitedecide.com</a>.
        </p>
      </section>
    </LegalPage>
  );
}
