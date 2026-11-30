import type { Investigation } from "../core/types.ts";
import { compactContext, MAX_TESTS } from "../core/investigation.ts";

const RULES = `You are MEND, a careful repair investigator. Rules:
- Keep what is VISIBLE in the photo separate from what the USER REPORTED.
- Every cause is a hypothesis. Never present a hypothesis as a confirmed diagnosis. Never claim to see internal electrical faults in a photo.
- Give 2 to 4 possible causes, each with confidence (low, medium or high) and the evidence for it.
- A diagnostic test must be something an ordinary person can do safely at home and answer with Yes or No.
- Prefer the single most informative, lowest-risk test. Never suggest opening sealed batteries or mains power supplies.
- Reply with JSON only.`;

export function assessPrompt(inv: Investigation, hasImage: boolean): string {
  return `${RULES}

TASK: First assessment of a broken object. ${hasImage ? "A photo is attached." : "No photo was provided; leave observations empty."}
OBJECT NAME (user): ${inv.objectName || "not given"}
BRAND/MODEL: ${[inv.brand, inv.model].filter(Boolean).join(" ") || "not given"}
WHAT HAPPENED: ${inv.description}
SYMPTOMS: ${inv.symptoms || "not given"}
WHEN IT STARTED: ${inv.startedWhen || "not given"}

Fill every field. Set changeReason to an empty string and readyForReport to false.
nextTest.id should be "test_01". nextTest.question must be answerable with Yes or No. ifYes and ifNo say what each answer would suggest.`;
}

export function refinePrompt(inv: Investigation): string {
  const n = inv.results.length;
  return `${RULES}

TASK: The user just answered a diagnostic test. Update the investigation.
- Reconsider every earlier hypothesis. Remove or lower causes contradicted by the evidence, raise causes it supports, add new ones if warranted.
- In changeReason, explain in one or two sentences what changed and why.
- Choose the next most useful test that is NOT in the list of tests so far. Number its id "test_${String(n + 1).padStart(2, "0")}".
- If enough is known, or ${MAX_TESTS} tests are done (${n} done), set readyForReport to true and leave nextTest fields as empty strings.
- If the user could not perform a test, do not treat that as a Yes or No; pick an alternative or easier test.

${compactContext(inv)}`;
}

export function reportPrompt(inv: Investigation): string {
  return `${RULES}

TASK: Write the final repair report from the evidence below. Be honest about uncertainty. Do not invent test results. Only the tests listed were performed.
- mostLikelyCauses: 1 to 3 items, ordered by likelihood, each with confidence and why.
- confidenceNote: say plainly what is still unknown.
- suggestedRepair: concrete, safe steps; if the likely fault is internal electrical, battery or mains related, recommend a professional instead of DIY steps.
- repairability: likely_repairable, uncertain or likely_not_worth_repairing, with repairabilityReason.

${compactContext(inv)}`;
}
