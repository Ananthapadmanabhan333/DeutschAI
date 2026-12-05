import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, Placeholder, Section } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      summary="The agreement between you and DeutschAI when you create an account, practise and buy a plan."
    >
      <Section title="Who you're dealing with">
        <p>
          DeutschAI is provided by <Placeholder>company legal name</Placeholder>,{" "}
          <Placeholder>registered address</Placeholder>,{" "}
          <Placeholder>GSTIN, once registered</Placeholder>. Contact:{" "}
          <Placeholder>support email</Placeholder>.
        </p>
      </Section>

      <Section title="What DeutschAI is, and isn't">
        <ul>
          <li>
            A practice tool for learning German and preparing for German exams. It does not issue
            certificates.
          </li>
          <li>
            DeutschAI is not affiliated with, or endorsed by, the Goethe-Institut, telc, ÖSD or
            TestDaF. Exam names describe which format a practice test follows; the practice material
            is our own.
          </li>
          <li>
            Mock exam results and readiness are practice estimates, not official scores. We
            can&apos;t promise that you will pass an exam.
          </li>
          <li>
            Requirements for visas, recognition and jobs are set by authorities and employers.
            Always confirm the level you need with them.
          </li>
          <li>
            AI feedback can be wrong. Use Report a problem when an answer looks wrong; a person
            reviews it. See{" "}
            <Link href="/ai" className="underline underline-offset-4">
              How DeutschAI uses AI
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section title="Your account">
        <ul>
          <li>
            You need to be <Placeholder>minimum age</Placeholder> or older, and give a correct email
            address.
          </li>
          <li>Keep your password to yourself; you are responsible for use of your account.</li>
          <li>One account per person. Accounts can&apos;t be shared or resold.</li>
          <li>
            We may suspend an account that breaks these terms, and will tell you why unless the law
            prevents it.
          </li>
        </ul>
      </Section>

      <Section title="Plans and payments">
        <ul>
          <li>
            The free plan has limits on AI feedback and practice. Paid plans and their prices,
            including GST, are on the Plans page before you pay.
          </li>
          <li>
            Monthly and annual plans renew automatically until you cancel. We remind you before each
            renewal: 7 days before an annual one, 3 days before a monthly one.
          </li>
          <li>
            Cancel on the Plan page in two taps; nothing more is charged and your plan continues to
            the end of the period you paid for. Plans bought in Google Play are managed in Google
            Play.
          </li>
          <li>
            If a renewal payment fails, your plan stays active for 3 more days while you fix it,
            then moves to the free plan. Your progress is kept.
          </li>
          <li>
            Refunds are explained on{" "}
            <Link href="/refunds" className="underline underline-offset-4">
              Cancellation and refunds
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section title="Using DeutschAI fairly">
        <ul>
          <li>
            Don&apos;t try to get around plan limits, access other people&apos;s data or overload
            the service.
          </li>
          <li>Don&apos;t use DeutschAI to cheat in a real exam.</li>
          <li>
            Don&apos;t send unlawful, abusive or other people&apos;s personal content to the tutor.
          </li>
          <li>Don&apos;t copy or resell our lessons, exercises or practice exams.</li>
        </ul>
      </Section>

      <Section title="Your content">
        <p>
          What you write and say stays yours. You allow us to process it to give you feedback and
          run the service, as described in the{" "}
          <Link href="/privacy" className="underline underline-offset-4">
            privacy policy
          </Link>
          .
        </p>
      </Section>

      <Section title="The closed beta">
        <p>
          While DeutschAI is in a closed beta, you need an invite code, features may change or be
          paused, and we may ask for your feedback.{" "}
          <Placeholder>beta-specific terms to confirm</Placeholder>
        </p>
      </Section>

      <Section title="Liability, law and disputes">
        <p>
          <Placeholder>
            limitation of liability, governing law and courts, dispute resolution
          </Placeholder>
        </p>
      </Section>

      <Section title="Changes to these terms">
        <p>
          We&apos;ll tell you in the app before a change applies. If you don&apos;t agree, you can
          cancel your plan and stop using DeutschAI.
        </p>
      </Section>
    </LegalPage>
  );
}
