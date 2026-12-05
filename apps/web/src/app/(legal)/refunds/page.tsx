import type { Metadata } from "next";

import { LegalPage, Placeholder, Section } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Cancellation and refunds" };

export default function RefundsPage() {
  return (
    <LegalPage
      title="Cancellation and refunds"
      summary="How to stop a plan renewing, and when you get your money back."
    >
      <Section title="Cancelling">
        <ul>
          <li>
            On the web: Plan page, Cancel renewal, then confirm. That&apos;s all; there are no
            offers to click through.
          </li>
          <li>Nothing more is charged. Your plan continues until the end of the paid period.</li>
          <li>Plans bought in the Android app are cancelled in Google Play.</li>
          <li>A Level Pass never renews, so there is nothing to cancel.</li>
        </ul>
      </Section>

      <Section title="Refunds">
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  Plan
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Refund
                </th>
              </tr>
            </thead>
            <tbody className="divide-y align-top">
              <tr>
                <th scope="row" className="px-4 py-3 text-left font-medium">
                  Exam Prep Monthly
                </th>
                <td className="px-4 py-3">
                  No refund window: cancel any time and it won&apos;t renew.
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 text-left font-medium">
                  Exam Prep Annual
                </th>
                <td className="px-4 py-3">
                  Full refund within 7 days of your first purchase, from the Plan page.
                </td>
              </tr>
              <tr>
                <th scope="row" className="px-4 py-3 text-left font-medium">
                  Level Pass
                </th>
                <td className="px-4 py-3">
                  Full refund within 7 days of your first purchase, from the Plan page.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul>
          <li>
            A refund within the window is automatic: the money goes back to how you paid and the
            plan ends then. Banks usually take <Placeholder>number</Placeholder> working days to
            show it.
          </li>
          <li>
            Outside the window, you can still ask from the Plan page. Our support team decides and
            tells you why in the app.
          </li>
          <li>When an add-on is refunded, its unused credits are removed.</li>
          <li>Purchases in Google Play are refunded under Google Play&apos;s rules.</li>
        </ul>
        <p>
          Prices and refund windows are those shown before you pay.{" "}
          <Placeholder>statutory rights wording to confirm</Placeholder>
        </p>
      </Section>
    </LegalPage>
  );
}
