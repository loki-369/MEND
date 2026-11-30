import { Schema } from "firebase/ai";

const strArr = () => Schema.array({ items: Schema.string() });

const cause = Schema.object({
  properties: {
    cause: Schema.string(),
    reason: Schema.string(),
    confidence: Schema.enumString({ enum: ["low", "medium", "high"] }),
    evidence: strArr(),
  },
});

const test = Schema.object({
  properties: {
    id: Schema.string(),
    title: Schema.string(),
    instructions: Schema.string(),
    tools: strArr(),
    safetyLevel: Schema.enumString({ enum: ["low", "medium", "high"] }),
    question: Schema.string(),
    ifYes: Schema.string(),
    ifNo: Schema.string(),
    expectedObservations: strArr(),
  },
});

export const assessmentSchema = Schema.object({
  properties: {
    object: Schema.object({ properties: { name: Schema.string(), category: Schema.string() } }),
    summary: Schema.string(),
    observations: strArr(),
    symptoms: strArr(),
    possibleCauses: Schema.array({ items: cause }),
    missingInformation: strArr(),
    safetyWarnings: strArr(),
    nextTest: test,
    readyForReport: Schema.boolean(),
    changeReason: Schema.string(),
  },
});

export const reportSchema = Schema.object({
  properties: {
    objectIdentification: Schema.string(),
    reportedProblem: Schema.string(),
    observedEvidence: strArr(),
    mostLikelyCauses: Schema.array({
      items: Schema.object({
        properties: { cause: Schema.string(), confidence: Schema.enumString({ enum: ["low", "medium", "high"] }), why: Schema.string() },
      }),
    }),
    confidenceNote: Schema.string(),
    suggestedRepair: Schema.string(),
    toolsAndMaterials: strArr(),
    difficulty: Schema.enumString({ enum: ["easy", "moderate", "hard"] }),
    safetyWarnings: strArr(),
    professionalHelp: Schema.object({ properties: { recommended: Schema.boolean(), why: Schema.string() } }),
    repairability: Schema.enumString({ enum: ["likely_repairable", "uncertain", "likely_not_worth_repairing"] }),
    repairabilityReason: Schema.string(),
    recommendedNextAction: Schema.string(),
  },
});

export const pingSchema = Schema.object({ properties: { reply: Schema.string() } });
