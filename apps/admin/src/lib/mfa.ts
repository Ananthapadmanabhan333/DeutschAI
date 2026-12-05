/** What the admin app shows before staff tools (PRD CMS-NFR-02): the tools, a code prompt for
 * an enrolled authenticator app, or the enrolment screen. */
export type MfaStep = "tools" | "verify" | "enrol";

export function mfaStep(
  required: boolean,
  currentLevel: string | null,
  hasFactor: boolean,
): MfaStep {
  if (!required || currentLevel === "aal2") return "tools";
  return hasFactor ? "verify" : "enrol";
}
