import type { Assessment, Cause, Confidence, DiagTest, ReportBody, SafetyLevel } from "./types.ts";
import { CONFIDENCES, DIFFICULTIES, REPAIRABILITY, SAFETY_LEVELS } from "./types.ts";

const str = (v: unknown, d = ""): string => (typeof v === "string" ? v.trim() : d);
const strs = (v: unknown, max = 8): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean).slice(0, max) : [];
function oneOf<T extends string>(v: unknown, allowed: readonly T[], d: T): T {
  const s = typeof v === "string" ? (v.trim().toLowerCase() as T) : d;
  return allowed.includes(s) ? s : d;
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Pull a JSON object out of model text (handles code fences and stray prose). Throws if none found. */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("Model did not return JSON");
  }
}

function toCause(v: unknown): Cause | null {
  if (!isObj(v)) return null;
  const cause = str(v.cause);
  if (!cause) return null;
  return {
    cause,
    reason: str(v.reason),
    confidence: oneOf<Confidence>(v.confidence, CONFIDENCES, "low"),
    evidence: strs(v.evidence, 4),
  };
}

function toTest(v: unknown, fallbackId: string): DiagTest | null {
  if (!isObj(v)) return null;
  const title = str(v.title);
  const question = str(v.question);
  if (!title || !question) return null;
  return {
    id: str(v.id) || fallbackId,
    title,
    instructions: str(v.instructions),
    tools: strs(v.tools, 6),
    safetyLevel: oneOf<SafetyLevel>(v.safetyLevel, SAFETY_LEVELS, "low"),
    question,
    ifYes: str(v.ifYes),
    ifNo: str(v.ifNo),
    expectedObservations: strs(v.expectedObservations, 4),
  };
}

export function toAssessment(raw: unknown, testNumber: number): Assessment {
  const r = isObj(raw) ? raw : {};
  const obj = isObj(r.object) ? r.object : {};
  const causes = (Array.isArray(r.possibleCauses) ? r.possibleCauses : [])
    .map(toCause)
    .filter((c): c is Cause => c !== null)
    .slice(0, 5);
  const nextTest = toTest(r.nextTest, `test_${String(testNumber).padStart(2, "0")}`);
  return {
    object: { name: str(obj.name, "Unidentified object") || "Unidentified object", category: str(obj.category, "other") || "other" },
    summary: str(r.summary),
    observations: strs(r.observations),
    symptoms: strs(r.symptoms),
    possibleCauses: causes,
    missingInformation: strs(r.missingInformation),
    safetyWarnings: strs(r.safetyWarnings),
    nextTest,
    readyForReport: r.readyForReport === true || nextTest === null,
    changeReason: str(r.changeReason),
  };
}

export function toReportBody(raw: unknown): ReportBody {
  const r = isObj(raw) ? raw : {};
  const prof = isObj(r.professionalHelp) ? r.professionalHelp : {};
  const causes = (Array.isArray(r.mostLikelyCauses) ? r.mostLikelyCauses : [])
    .filter(isObj)
    .map((c) => ({ cause: str(c.cause), confidence: oneOf<Confidence>(c.confidence, CONFIDENCES, "low"), why: str(c.why) }))
    .filter((c) => c.cause)
    .slice(0, 4);
  return {
    objectIdentification: str(r.objectIdentification),
    reportedProblem: str(r.reportedProblem),
    observedEvidence: strs(r.observedEvidence),
    mostLikelyCauses: causes,
    confidenceNote: str(r.confidenceNote),
    suggestedRepair: str(r.suggestedRepair),
    toolsAndMaterials: strs(r.toolsAndMaterials),
    difficulty: oneOf(r.difficulty, DIFFICULTIES, "moderate"),
    safetyWarnings: strs(r.safetyWarnings),
    professionalHelp: { recommended: prof.recommended === true, why: str(prof.why) },
    repairability: oneOf(r.repairability, REPAIRABILITY, "uncertain"),
    repairabilityReason: str(r.repairabilityReason),
    recommendedNextAction: str(r.recommendedNextAction),
  };
}
