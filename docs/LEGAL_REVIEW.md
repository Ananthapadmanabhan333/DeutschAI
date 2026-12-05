# Legal review: drafts and open questions

The four legal pages in the web app (`apps/web/src/app/(legal)`) are drafts written by the team
on 6 December 2026 from how DeutschAI works. Nothing on them has been reviewed by a lawyer.
This page lists what the lawyer is asked to review and decide; the PRD's open questions are
referenced where they overlap (PRD section 20).

## Pages to review

| Page | Path | Source of the facts |
| --- | --- | --- |
| Privacy policy | `/privacy` | docs/SPEAKING.md (consent, retention), docs/AI_GATEWAY.md (redaction, pseudonyms, provider terms), docs/ANALYTICS.md (usage sharing), docs/OPERATIONS.md (export) |
| Terms of use | `/terms` | docs/BILLING.md, docs/EXAMS.md (practice estimates), the PRD's honesty rules |
| Cancellation and refunds | `/refunds` | docs/BILLING.md (plans, refund windows, cancellation, grace period) |
| How DeutschAI uses AI | `/ai` | docs/AI_GATEWAY.md, docs/TUTOR.md, docs/WRITING.md, docs/SPEAKING.md, docs/LISTENING.md |

## Details to supply (highlighted placeholders)

- Company legal name, registered address and GSTIN.
- Support and privacy contact emails; the grievance officer's name and contact (DPDP Act).
- Minimum age for an account.
- How long a deletion request takes, and how long payment and invoice records are kept.
- Bank refund timing to quote.
- The error-tracking provider, once chosen.
- Safeguards for AI providers processing text outside India.
- Limitation of liability, governing law, courts and dispute resolution.
- Beta-specific terms.

## Questions

1. **Consent wording (DPDP).** Are the voice-processing, usage-sharing and exam-result consents
   valid as worded in the apps, and is a separate notice needed at sign-up? (PRD OQ-05)
2. **Children.** What minimum age, and is verifiable parental consent needed for anyone under
   18? The product is designed for adults.
3. **Account deletion.** Learners can now delete their account in the app, at once; emailed
   requests are handled by support. What is the deadline to act on an emailed request? Is it
   right to keep GST invoices (with no link to the person) after deletion, and for how long?
   Deleting doesn't refund the time left on a plan, and a Google Play plan must be cancelled in
   the store first: is that acceptable as worded?
4. **Cross-border processing.** Learner text (with contact and payment details removed, under a
   pseudonymous ID) goes to Google and OpenAI. What notice and contractual terms are needed?
5. **Exam names.** May the exam names be used descriptively as worded ("not affiliated with, or
   endorsed by…"), and are the practice-estimate disclaimers sufficient? (PRD OQ-03)
6. **Auto-renewal.** Are the renewal reminders (7 days annual, 3 days monthly, in the app and by
   push) enough, or are email/SMS and RBI pre-debit notices required before launch? (docs/BILLING.md)
7. **Refunds.** Is a no-refund window on the monthly plan acceptable with two-tap cancellation,
   and what statutory wording must the refund page carry?
8. **Prices.** Plan prices are not yet approved (PRD OQ-02); the pages show the prices in force
   when a learner pays.
9. **AI disclosure.** Is the `/ai` page, with the "Report a problem" route and the practice-
   estimate labels, sufficient disclosure for AI-generated feedback?
10. **Google Play.** Wording for purchases made and refunded through Google Play (PRD OQ-08).

## After review

Replace the placeholders, remove the draft banner per page (`LegalPage` in
`apps/web/src/components/legal/legal-page.tsx`), update `DRAFT_DATE` to the effective date, and
record the reviewer and date here.
