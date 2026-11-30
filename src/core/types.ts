export type Confidence = "low" | "medium" | "high";
export type SafetyLevel = "low" | "medium" | "high";
export type Route = "auto" | "local" | "cloud";
export type Source = "ON_DEVICE" | "IN_CLOUD" | "UNKNOWN";
export type Answer = "yes" | "no" | "unable";

export const CONFIDENCES: readonly Confidence[] = ["low", "medium", "high"];
export const SAFETY_LEVELS: readonly SafetyLevel[] = ["low", "medium", "high"];
export const DIFFICULTIES = ["easy", "moderate", "hard"] as const;
export const REPAIRABILITY = ["likely_repairable", "uncertain", "likely_not_worth_repairing"] as const;

export interface Cause {
  cause: string;
  reason: string;
  confidence: Confidence;
  evidence: string[];
}

export interface DiagTest {
  id: string;
  title: string;
  instructions: string;
  tools: string[];
  safetyLevel: SafetyLevel;
  /** A single yes/no question the user can answer after doing the test. */
  question: string;
  ifYes: string;
  ifNo: string;
  expectedObservations: string[];
}

export interface Assessment {
  object: { name: string; category: string };
  summary: string;
  observations: string[]; // visible in the photo
  symptoms: string[]; // reported by the user
  possibleCauses: Cause[]; // hypotheses, never confirmed diagnoses
  missingInformation: string[];
  safetyWarnings: string[];
  nextTest: DiagTest | null;
  readyForReport: boolean;
  changeReason: string; // why the assessment changed (empty on the first pass)
}

export interface TestResult {
  testId: string;
  title: string;
  question: string;
  answer: Answer;
  note: string;
  at: number;
}

export interface AIStamp {
  step: "assess" | "refine" | "report" | "self-test";
  source: Source;
  route: Route;
  ms: number;
  at: number;
  /** True when Auto mode had to retry in the cloud after on-device output was unusable. */
  cloudRetry?: boolean;
}

export interface ReportBody {
  objectIdentification: string;
  reportedProblem: string;
  observedEvidence: string[];
  mostLikelyCauses: { cause: string; confidence: Confidence; why: string }[];
  confidenceNote: string;
  suggestedRepair: string;
  toolsAndMaterials: string[];
  difficulty: (typeof DIFFICULTIES)[number];
  safetyWarnings: string[];
  professionalHelp: { recommended: boolean; why: string };
  repairability: (typeof REPAIRABILITY)[number];
  repairabilityReason: string;
  recommendedNextAction: string;
}

export interface Report {
  body: ReportBody;
  createdAt: number;
  source: Source;
}

export interface Investigation {
  id: string;
  createdAt: number;
  updatedAt: number;
  objectName: string;
  brand: string;
  model: string;
  description: string;
  symptoms: string;
  startedWhen: string;
  imageBlob: Blob | null;
  imageType: string;
  assessments: Assessment[]; // history: [0] is the initial assessment
  assessmentStamps: AIStamp[]; // parallel to assessments
  results: TestResult[];
  report: Report | null;
  /** Set when the workflow was stopped for safety; no further diagnosis is offered. */
  halted: string | null;
}
