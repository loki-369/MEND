import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import type { Schema } from "firebase/ai";
import { useSyncExternalStore } from "react";
import { app } from "../firebase.ts";
import type { Route, Source } from "../core/types.ts";
import { pingSchema } from "./schemas.ts";

/**
 * Firebase AI Logic, hybrid inference.
 *   Auto        -> InferenceMode.PREFER_ON_DEVICE (on-device when available, otherwise cloud)
 *   Local only  -> InferenceMode.ONLY_ON_DEVICE   (throws if the on-device model is unavailable)
 *   Cloud only  -> InferenceMode.ONLY_IN_CLOUD
 * The source shown in the UI is read from result.response.inferenceSource, never inferred.
 */
const ai = getAI(app, { backend: new GoogleAIBackend() });
// The SDK throws "Must provide a model name" if inCloudParams has no model, even in on-device-only modes,
// so a cloud model is always set explicitly. Override with VITE_CLOUD_MODEL.
const DEFAULT_CLOUD_MODEL = "gemini-3.5-flash-lite"; // gemini-2.5-flash-lite returns 404 "no longer available to new users"
const CLOUD_MODEL = (import.meta.env.VITE_CLOUD_MODEL as string | undefined) || DEFAULT_CLOUD_MODEL;

const MODE = {
  auto: InferenceMode.PREFER_ON_DEVICE,
  local: InferenceMode.ONLY_ON_DEVICE,
  cloud: InferenceMode.ONLY_IN_CLOUD,
} as const;

const TEXT = { type: "text", languages: ["en"] };
const IMAGE = { type: "image" };

export interface InlineImage {
  mimeType: string;
  data: string; // base64, no data: prefix
}

const cache = new Map<string, ReturnType<typeof getGenerativeModel>>();

/** Config persists for the lifetime of a model instance, so instances are cached per route/schema/input type. */
function modelFor(route: Route, key: string, schema: Schema, multimodal: boolean) {
  const id = `${route}|${key}|${multimodal ? "mm" : "txt"}`;
  let m = cache.get(id);
  if (!m) {
    const config = {
      mode: MODE[route],
      onDeviceParams: {
        createOptions: { expectedInputs: multimodal ? [TEXT, IMAGE] : [TEXT], expectedOutputs: [TEXT] },
        promptOptions: { responseConstraint: schema },
      },
      inCloudParams: {
        model: CLOUD_MODEL,
        generationConfig: { responseMimeType: "application/json", responseSchema: schema },
      },
    };
    // Loosely typed on purpose: on-device option typings differ between SDK versions.
    m = getGenerativeModel(ai, config as never);
    cache.set(id, m);
  }
  return m;
}

export interface RawResult {
  text: string;
  source: Source;
  ms: number;
}

const TIMEOUT_MS = 150_000;
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("The request timed out. Try again, or switch inference mode.")), ms);
    p.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

export async function generate(opts: { route: Route; key: string; schema: Schema; prompt: string; image?: InlineImage | null }): Promise<RawResult> {
  const model = modelFor(opts.route, opts.key, opts.schema, Boolean(opts.image));
  const t0 = performance.now();
  const input = opts.image ? [opts.prompt, { inlineData: { mimeType: opts.image.mimeType, data: opts.image.data } }] : opts.prompt;
  const result = await withTimeout(model.generateContent(input as never), TIMEOUT_MS);
  const ms = Math.round(performance.now() - t0);
  const raw = (result.response as unknown as { inferenceSource?: string }).inferenceSource;
  // The SDK's InferenceSource values are lowercase ("on_device" / "in_cloud"); normalise before mapping.
  const norm = typeof raw === "string" ? raw.toLowerCase() : "";
  const source: Source = norm === "on_device" ? "ON_DEVICE" : norm === "in_cloud" ? "IN_CLOUD" : "UNKNOWN";
  noteSource(source);
  return { text: result.response.text(), source, ms };
}

/* ---------- Device state: availability, download, initialisation and last real source are four different things ---------- */

type LanguageModelGlobal = { availability: (o?: unknown) => Promise<string> };

export interface DeviceState {
  /** Prompt API availability for text input: available | downloadable | downloading | unavailable | not-supported | error:... */
  textAvailability: string;
  /** Same check including image input (needs the multimodal flag in Chrome). */
  imageAvailability: string;
  download: "idle" | "running" | "done" | "error";
  downloadProgress: number;
  downloadError: string;
  /** True once initializeDeviceModel() resolved in this tab. */
  initialised: boolean;
  /** Source reported by the SDK for the most recent request. null until a request has run. */
  lastSource: Source | null;
}

let state: DeviceState = {
  textAvailability: "checking…",
  imageAvailability: "checking…",
  download: "idle",
  downloadProgress: 0,
  downloadError: "",
  initialised: false,
  lastSource: null,
};
const listeners = new Set<() => void>();
const setState = (patch: Partial<DeviceState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDeviceState = (): DeviceState => useSyncExternalStore(subscribe, () => state);

function noteSource(s: Source) {
  setState({ lastSource: s });
}

async function availability(withImage: boolean): Promise<string> {
  const LM = (self as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
  if (!LM) return "not-supported";
  try {
    return await LM.availability({ expectedInputs: withImage ? [TEXT, IMAGE] : [TEXT], expectedOutputs: [TEXT] });
  } catch (e) {
    return `error: ${e instanceof Error ? e.message : String(e)}`;
  }
}

export async function refreshAvailability(): Promise<void> {
  const [t, i] = await Promise.all([availability(false), availability(true)]);
  setState({ textAvailability: t, imageAvailability: i });
}

/** Must be called from a user gesture (button click). Triggers the Gemini Nano download if needed. */
export async function initialiseDevice(): Promise<void> {
  setState({ download: "running", downloadProgress: 0, downloadError: "" });
  try {
    const m = modelFor("local", "init", pingSchema, false) as unknown as {
      initializeDeviceModel: (cb: (v: number) => void) => Promise<void> | void;
    };
    await Promise.resolve(m.initializeDeviceModel((p) => setState({ downloadProgress: p })));
    setState({ download: "done", downloadProgress: 1, initialised: true });
  } catch (e) {
    setState({ download: "error", downloadError: e instanceof Error ? e.message : String(e) });
  }
  await refreshAvailability();
}
