import type { Answer, Assessment, DiagTest, Investigation, TestResult } from "./types.ts";

export const MAX_TESTS = 6;

const STOP = new Set(["the", "a", "an", "to", "of", "and", "or", "your", "with", "on", "in", "is", "it", "for", "check", "test", "try"]);
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );

/** True if `test` is (nearly) the same as one already performed, so the app never repeats a question. */
export function isRepeat(test: DiagTest, previous: Pick<TestResult, "title" | "question">[]): boolean {
  const a = tokens(`${test.title} ${test.question}`);
  if (a.size === 0) return false;
  return previous.some((p) => {
    const b = tokens(`${p.title} ${p.question}`);
    let inter = 0;
    for (const t of a) if (b.has(t)) inter++;
    // Overlap coefficient: a paraphrase of an earlier test shares most of the shorter one's words.
    return inter >= 3 && inter / Math.min(a.size, b.size) >= 0.7;
  });
}

export const ANSWER_LABEL: Record<Answer, string> = {
  yes: "Yes",
  no: "No",
  unable: "Could not perform this test",
};

const cut = (s: string, n = 400) => (s.length > n ? s.slice(0, n) + "…" : s);

export function latestAssessment(inv: Pick<Investigation, "assessments">): Assessment | null {
  return inv.assessments.length ? inv.assessments[inv.assessments.length - 1] : null;
}

/** Compact text context for follow-up calls. Kept short: the on-device model has a ~9k token window. */
export function compactContext(inv: Investigation): string {
  const first = inv.assessments[0];
  const last = latestAssessment(inv);
  const lines: string[] = [];
  lines.push(`OBJECT: ${last?.object.name ?? (inv.objectName || "unknown")} (${last?.object.category ?? "unknown"})`);
  if (inv.brand || inv.model) lines.push(`BRAND/MODEL: ${[inv.brand, inv.model].filter(Boolean).join(" ")}`);
  lines.push(`USER DESCRIPTION: ${cut(inv.description)}`);
  if (inv.symptoms) lines.push(`SYMPTOMS: ${cut(inv.symptoms)}`);
  if (inv.startedWhen) lines.push(`STARTED: ${cut(inv.startedWhen, 120)}`);
  if (first?.observations.length) lines.push(`VISIBLE IN PHOTO: ${first.observations.map((o) => cut(o, 160)).join("; ")}`);
  if (last?.possibleCauses.length) {
    lines.push("CURRENT HYPOTHESES:");
    last.possibleCauses.forEach((c, i) => lines.push(`${i + 1}. ${c.cause} [${c.confidence}] - ${cut(c.reason, 160)}`));
  }
  if (inv.results.length) {
    lines.push("TESTS SO FAR (do not repeat these):");
    inv.results.forEach((r, i) =>
      lines.push(`${i + 1}. ${r.title} | ${r.question} -> ${ANSWER_LABEL[r.answer].toUpperCase()}${r.note ? ` (${cut(r.note, 160)})` : ""}`),
    );
  }
  return lines.join("\n");
}

export interface Resolved {
  assessment: Assessment;
  /** Non-null when the workflow must stop for safety. */
  halt: string | null;
}

/**
 * Resolve the next test: drop repeats, enforce the cap, and stop on high-risk tests.
 * Deterministic, so a weak model cannot loop the user or steer them into a dangerous action.
 */
export function resolveNext(a: Assessment, results: TestResult[]): Resolved {
  // Hazard phrases are matched on the USER's words only (App.tsx). Model advice such as "stop if it emits a
  // burning smell" is conditional guidance, not a report of danger, so it must not halt the workflow.
  if (a.nextTest && a.nextTest.safetyLevel === "high") {
    return {
      assessment: { ...a, nextTest: null, readyForReport: false },
      halt: "The next step the assistant proposed was rated high risk, so MEND will not offer it. A qualified professional should take over from here.",
    };
  }
  if (results.length >= MAX_TESTS) return { assessment: { ...a, nextTest: null, readyForReport: true }, halt: null };
  if (a.nextTest && isRepeat(a.nextTest, results)) return { assessment: { ...a, nextTest: null, readyForReport: true }, halt: null };
  return { assessment: a, halt: null };
}
