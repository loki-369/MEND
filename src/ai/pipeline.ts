import type { Schema } from "firebase/ai";
import { generate } from "./hybrid.ts";
import type { InlineImage } from "./hybrid.ts";
import { assessmentSchema, pingSchema, reportSchema } from "./schemas.ts";
import { assessPrompt, refinePrompt, reportPrompt } from "./prompts.ts";
import { extractJson, toAssessment, toReportBody } from "../core/normalize.ts";
import { mergeWarnings, standingWarnings } from "../core/safety.ts";
import { resolveNext } from "../core/investigation.ts";
import type { AIStamp, Assessment, Investigation, Report, Route } from "../core/types.ts";

interface Json {
  raw: unknown;
  stamp: AIStamp;
}

/**
 * One structured call with validation:
 *  1. run the request on the chosen route
 *  2. parse JSON; on failure retry once with a stricter instruction
 *  3. Auto mode only: if the on-device output is still unusable, retry once in the cloud and say so in the stamp
 * Local-only mode never falls back, it surfaces the error instead.
 */
async function callJson(a: { step: AIStamp["step"]; route: Route; key: string; schema: Schema; prompt: string; image?: InlineImage | null }): Promise<Json> {
  let lastErr: unknown;
  let lastSource = "UNKNOWN" as AIStamp["source"];
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = attempt === 0 ? a.prompt : `${a.prompt}\n\nReturn ONLY one valid JSON object matching the schema. No prose, no markdown.`;
    const r = await generate({ route: a.route, key: a.key, schema: a.schema, prompt, image: a.image });
    lastSource = r.source;
    try {
      return { raw: extractJson(r.text), stamp: { step: a.step, source: r.source, route: a.route, ms: r.ms, at: Date.now() } };
    } catch (e) {
      lastErr = e;
    }
  }
  if (a.route === "auto" && lastSource === "ON_DEVICE") {
    const r = await generate({ route: "cloud", key: a.key, schema: a.schema, prompt: a.prompt, image: a.image });
    return { raw: extractJson(r.text), stamp: { step: a.step, source: r.source, route: a.route, ms: r.ms, at: Date.now(), cloudRetry: true } };
  }
  throw lastErr instanceof Error ? lastErr : new Error("The model returned an unusable response.");
}

async function blobToBase64(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("Could not read the image."));
    fr.onload = () => resolve(String(fr.result).split(",")[1] ?? "");
    fr.readAsDataURL(b);
  });
}

export interface StepResult {
  assessment: Assessment;
  stamp: AIStamp;
  halt: string | null;
}

function finish(inv: Investigation, raw: unknown, stamp: AIStamp, results: Investigation["results"]): StepResult {
  const parsed = toAssessment(raw, results.length + 1);
  const standing = standingWarnings(inv.objectName, inv.description, inv.symptoms, parsed.object.name, parsed.object.category);
  const { assessment, halt } = resolveNext({ ...parsed, safetyWarnings: mergeWarnings(standing, parsed.safetyWarnings) }, results);
  return { assessment, stamp, halt };
}

export async function assess(inv: Investigation, route: Route): Promise<StepResult> {
  const image: InlineImage | null = inv.imageBlob ? { mimeType: inv.imageType || "image/jpeg", data: await blobToBase64(inv.imageBlob) } : null;
  const { raw, stamp } = await callJson({ step: "assess", route, key: "assess", schema: assessmentSchema, prompt: assessPrompt(inv, Boolean(image)), image });
  return finish(inv, raw, stamp, inv.results);
}

/** Follow-ups are text-only: the photo was analysed once and its observations travel in the compact context. */
export async function refine(inv: Investigation, route: Route): Promise<StepResult> {
  const { raw, stamp } = await callJson({ step: "refine", route, key: "assess", schema: assessmentSchema, prompt: refinePrompt(inv) });
  return finish(inv, raw, stamp, inv.results);
}

export async function makeReport(inv: Investigation, route: Route): Promise<Report> {
  const { raw, stamp } = await callJson({ step: "report", route, key: "report", schema: reportSchema, prompt: reportPrompt(inv) });
  const body = toReportBody(raw);
  const last = inv.assessments[inv.assessments.length - 1];
  const standing = standingWarnings(inv.objectName, inv.description, inv.symptoms, last?.object.name ?? "", last?.object.category ?? "");
  body.safetyWarnings = mergeWarnings(standing, body.safetyWarnings);
  return { body, createdAt: Date.now(), source: stamp.source };
}

export async function selfTest(route: Route): Promise<AIStamp> {
  const r = await generate({ route, key: "ping", schema: pingSchema, prompt: 'Reply with JSON: {"reply":"ready"}' });
  return { step: "self-test", source: r.source, route, ms: r.ms, at: Date.now() };
}
