import { useState } from "react";
import { initialiseDevice, refreshAvailability, useDeviceState } from "../ai/hybrid.ts";
import { selfTest } from "../ai/pipeline.ts";
import type { AIStamp, Route } from "../core/types.ts";
import { SourceBadge, StampLine } from "./SourceBadge.tsx";
import { appCheckActive, firebaseConfigured } from "../firebase.ts";

const ROUTES: { id: Route; label: string; blurb: string }[] = [
  { id: "auto", label: "Auto", blurb: "On-device first (PREFER_ON_DEVICE). If the on-device model cannot handle a request, your text and photo are sent to Google's Gemini API through Firebase AI Logic." },
  { id: "local", label: "Local only", blurb: "On-device only (ONLY_ON_DEVICE). Nothing is sent for inference. If the on-device model is unavailable, requests fail instead of falling back." },
  { id: "cloud", label: "Cloud only", blurb: "Cloud only (ONLY_IN_CLOUD). Your text and photo are always sent to Google's Gemini API." },
];

function plain(a: string): string {
  switch (a) {
    case "available": return "Available (model is downloaded and ready)";
    case "downloadable": return "Downloadable (not on this device yet)";
    case "downloading": return "Downloading…";
    case "unavailable": return "Unavailable on this device or browser";
    case "not-supported": return "Not supported: Chrome's Prompt API was not found";
    default: return a;
  }
}

export function HybridPanel({ route, setRoute }: { route: Route; setRoute: (r: Route) => void }) {
  const d = useDeviceState();
  const [test, setTest] = useState<AIStamp | null>(null);
  const [testErr, setTestErr] = useState("");
  const [testing, setTesting] = useState(false);

  async function runTest() {
    setTesting(true);
    setTestErr("");
    try {
      setTest(await selfTest(route));
    } catch (e) {
      setTest(null);
      setTestErr(e instanceof Error ? e.message : String(e));
    } finally {
      setTesting(false);
    }
  }

  return (
    <details className="hybrid">
      <summary>
        <strong>Hybrid AI</strong>
        <span className="badge">{ROUTES.find((r) => r.id === route)?.label}</span>
        {d.lastSource ? <SourceBadge source={d.lastSource} route={route} /> : <span className="small muted">no request yet</span>}
        <span className="small muted">Open to check status</span>
      </summary>
      <div className="body">
        <div>
          <div className="seg" role="group" aria-label="Inference mode">
            {ROUTES.map((r) => (
              <button key={r.id} aria-pressed={route === r.id} onClick={() => setRoute(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>{ROUTES.find((r) => r.id === route)?.blurb}</p>
        </div>

        <dl className="kv">
          <dt>1. Availability</dt>
          <dd>Text: {plain(d.textAvailability)}<br />Image input: {plain(d.imageAvailability)}</dd>
          <dt>2. Model download</dt>
          <dd>
            {d.download === "idle" && "Not started in this tab."}
            {d.download === "running" && <><progress value={d.downloadProgress} max={1} /> {Math.round(d.downloadProgress * 100)}%</>}
            {d.download === "done" && "Finished."}
            {d.download === "error" && `Failed: ${d.downloadError}`}
          </dd>
          <dt>3. Initialisation</dt>
          <dd>{d.initialised ? "On-device model initialised in this tab." : "Not initialised yet. Happens on first on-device request, or press the button."}</dd>
          <dt>4. Last real inference source</dt>
          <dd>{d.lastSource ? <SourceBadge source={d.lastSource} route={route} /> : "No request has run yet. This value comes from the SDK's inferenceSource field, never from a guess."}</dd>
          <dt>Firebase</dt>
          <dd>{firebaseConfigured ? "Configured." : "Not configured: add your .env.local values."} App Check: {appCheckActive ? "active" : "not active (no reCAPTCHA key set)"}.</dd>
        </dl>

        <div className="row">
          <button className="btn small" onClick={() => void initialiseDevice()} disabled={d.download === "running"}>Download / initialise on-device model</button>
          <button className="btn small ghost" onClick={() => void refreshAvailability()}>Re-check availability</button>
          <button className="btn small ghost" onClick={() => void runTest()} disabled={testing}>{testing ? "Testing…" : "Run hybrid self-test"}</button>
        </div>
        {test && <div><StampLine stamp={test} /></div>}
        {testErr && <div className="notice danger" role="alert">{testErr}</div>}

        <p className="small muted" style={{ margin: 0 }}>
          On-device inference needs desktop Chrome 139+, the Prompt API flags enabled, and enough disk and GPU/RAM for Gemini Nano. If it is unavailable, Auto mode uses the cloud and says so. Investigations are stored only in this browser (IndexedDB).
        </p>
      </div>
    </details>
  );
}
