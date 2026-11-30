import { useCallback, useEffect, useRef, useState } from "react";
import { assess, makeReport, refine } from "./ai/pipeline.ts";
import { refreshAvailability } from "./ai/hybrid.ts";
import { severeHazard } from "./core/safety.ts";
import type { Answer, DiagTest, Investigation, Route, TestResult } from "./core/types.ts";
import { deleteInvestigation, getInvestigation, listInvestigations, newId, putInvestigation } from "./services/storage.ts";
import { Home } from "./components/Home.tsx";
import { History } from "./components/History.tsx";
import { HybridPanel } from "./components/HybridPanel.tsx";
import { NewInvestigation } from "./components/NewInvestigation.tsx";
import type { NewForm } from "./components/NewInvestigation.tsx";
import { ReportView } from "./components/ReportView.tsx";
import { Workspace } from "./components/Workspace.tsx";

type View = { name: "home" } | { name: "new" } | { name: "history" } | { name: "inv"; id: string } | { name: "report"; id: string };

function parseHash(): View {
  const [, a, id] = window.location.hash.replace(/^#/, "").split("/");
  if (a === "new") return { name: "new" };
  if (a === "history") return { name: "history" };
  if ((a === "inv" || a === "report") && id) return { name: a, id };
  return { name: "home" };
}
const go = (h: string) => { window.location.hash = h; };

function friendly(e: unknown, route: Route): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (route === "local") return `${msg} — On-device inference is not available here. Open the Hybrid AI panel to check availability or download the model, or switch to Auto.`;
  // Order matters: SDK errors say "Error fetching from <url>" even for 401/403, so check HTTP/App Check causes first.
  if (/app.?check/i.test(msg)) return `${msg} — Firebase App Check rejected the request. In local development, copy the "App Check debug token" printed in the browser console into Firebase console > App Check > your web app > Manage debug tokens (each localhost port needs its own token). See the README.`;
  if (/\[?(401|403)\b|permission|not (been )?enabled|API has not been used|PERMISSION_DENIED/i.test(msg)) return `${msg} — Access was refused. Check that AI Logic (Gemini Developer API) is enabled for this Firebase project and that App Check is set up. See the README.`;
  if (/\[?404\b|not found/i.test(msg)) return `${msg} — The cloud model may not be available to this project. Set VITE_CLOUD_MODEL in .env.local to another current Gemini model and restart the dev server.`;
  if (/failed to fetch|networkerror|offline|ERR_INTERNET|network request failed/i.test(msg)) return `${msg} — Check your internet connection and try again.`;
  return msg;
}

export default function App() {
  const [view, setView] = useState<View>(parseHash);
  const [route, setRouteState] = useState<Route>(() => {
    const r = localStorage.getItem("mend.route");
    return r === "local" || r === "cloud" || r === "auto" ? r : "auto";
  });
  const [list, setList] = useState<Investigation[]>([]);
  const [current, setCurrent] = useState<Investigation | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; retry?: () => void } | null>(null);
  const busyRef = useRef(false);

  const setRoute = (r: Route) => { localStorage.setItem("mend.route", r); setRouteState(r); };
  const refreshList = useCallback(() => { void listInvestigations().then(setList).catch(() => setList([])); }, []);

  useEffect(() => {
    const on = () => setView(parseHash());
    window.addEventListener("hashchange", on);
    refreshList();
    void refreshAvailability();
    return () => window.removeEventListener("hashchange", on);
  }, [refreshList]);

  // Load the investigation named in the URL (so a refresh keeps you where you were).
  useEffect(() => {
    if (view.name === "inv" || view.name === "report") {
      if (current?.id === view.id) return;
      void getInvestigation(view.id).then((i) => setCurrent(i ?? null));
    }
  }, [view, current?.id]);

  async function persist(inv: Investigation): Promise<Investigation> {
    const next = { ...inv, updatedAt: Date.now() };
    await putInvestigation(next);
    setCurrent(next);
    refreshList();
    return next;
  }

  /** Runs one AI action with a single-flight guard (no duplicate submissions), a status line and a retry option. */
  async function guarded(label: string, work: () => Promise<void>, retry: () => void) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(label);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError({ message: friendly(e, route), retry });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  function runAssess(inv: Investigation) {
    return guarded("Examining your photo and description…", async () => {
      const out = await assess(inv, route);
      await persist({ ...inv, assessments: [out.assessment], assessmentStamps: [out.stamp], halted: out.halt });
    }, () => void runAssess(inv));
  }

  function runRefine(inv: Investigation) {
    return guarded("Updating the diagnosis with your result…", async () => {
      const out = await refine(inv, route);
      await persist({
        ...inv,
        assessments: [...inv.assessments, out.assessment],
        assessmentStamps: [...inv.assessmentStamps, out.stamp],
        halted: out.halt,
      });
    }, () => void runRefine(inv));
  }

  function runReport(inv: Investigation) {
    return guarded("Writing your diagnostic report…", async () => {
      const report = await makeReport(inv, route);
      const saved = await persist({ ...inv, report });
      go(`#/report/${saved.id}`);
    }, () => void runReport(inv));
  }

  async function create(f: NewForm) {
    if (busyRef.current) return;
    const now = Date.now();
    const inv: Investigation = {
      id: newId(), createdAt: now, updatedAt: now,
      objectName: f.objectName.trim(), brand: f.brand.trim(), model: f.model.trim(),
      description: f.description, symptoms: f.symptoms.trim(), startedWhen: f.startedWhen.trim(),
      imageBlob: f.image, imageType: f.image ? "image/jpeg" : "",
      assessments: [], assessmentStamps: [], results: [], report: null, halted: null,
    };
    // Safety stop happens before any model is called.
    const hazard = severeHazard(inv.objectName, inv.description, inv.symptoms);
    const saved = await persist(hazard ? { ...inv, halted: hazard } : inv);
    go(`#/inv/${saved.id}`);
    if (!hazard) void runAssess(saved);
  }

  function answer(inv: Investigation, test: DiagTest, a: Answer, note: string) {
    if (busyRef.current) return;
    const result: TestResult = { testId: test.id, title: test.title, question: test.question, answer: a, note, at: Date.now() };
    const hazard = severeHazard(note);
    const next: Investigation = { ...inv, results: [...inv.results, result], halted: hazard };
    void persist(next).then((saved) => { if (!hazard) void runRefine(saved); });
  }

  async function remove(i: Investigation) {
    await deleteInvestigation(i.id);
    if (current?.id === i.id) setCurrent(null);
    refreshList();
  }

  const open = (i: Investigation) => go(i.report ? `#/report/${i.id}` : `#/inv/${i.id}`);
  const inv = current && (view.name === "inv" || view.name === "report") && current.id === view.id ? current : null;
  const needsAssess = inv && !inv.halted && inv.assessments.length === 0 && !busy && !error;

  return (
    <div className="shell">
      <header className="top">
        <button className="brand" onClick={() => go("#/")}>MEND<small>Give broken things a second chance</small></button>
        <nav aria-label="Main">
          <button className="link" onClick={() => go("#/new")}>New investigation</button>
          <button className="link" onClick={() => go("#/history")}>History</button>
        </nav>
      </header>

      <HybridPanel route={route} setRoute={setRoute} />

      {error && (
        <div className="notice danger" role="alert" style={{ marginBottom: 16 }}>
          <b>Something went wrong.</b> {error.message}
          <div className="row" style={{ marginTop: 8 }}>
            {error.retry && <button className="btn small" onClick={error.retry}>Try again</button>}
            <button className="btn small ghost" onClick={() => setError(null)}>Dismiss</button>
          </div>
        </div>
      )}

      <main>
        {view.name === "home" && <Home onStart={() => go("#/new")} list={list.slice(0, 4)} onOpen={open} onDelete={(i) => void remove(i)} />}
        {view.name === "new" && <NewInvestigation onSubmit={(f) => void create(f)} disabled={Boolean(busy)} />}
        {view.name === "history" && (
          <div className="fade"><h2>Investigation history</h2><History list={list} onOpen={open} onDelete={(i) => void remove(i)} /></div>
        )}
        {view.name === "inv" && inv && (
          <>
            <Workspace
              inv={inv}
              route={route}
              busy={busy}
              onAnswer={(t, a, n) => answer(inv, t, a, n)}
              onReport={() => void runReport(inv)}
              onOpenReport={() => go(`#/report/${inv.id}`)}
            />
            {needsAssess && (
              <div className="card" style={{ marginTop: 16 }}>
                <p>This investigation has not been assessed yet.</p>
                <button className="btn" onClick={() => void runAssess(inv)}>Run assessment</button>
              </div>
            )}
          </>
        )}
        {view.name === "report" && inv && inv.report && <ReportView inv={inv} onBack={() => go(`#/inv/${inv.id}`)} />}
        {(view.name === "inv" || view.name === "report") && !inv && <p className="muted">Loading… If nothing appears, this investigation may have been deleted. <button className="link" onClick={() => go("#/history")}>Go to history</button></p>}
      </main>
    </div>
  );
}
