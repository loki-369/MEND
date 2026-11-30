import { useState } from "react";
import type { Answer, DiagTest, Investigation, Route } from "../core/types.ts";
import { ANSWER_LABEL, latestAssessment, MAX_TESTS } from "../core/investigation.ts";
import { PROFESSIONAL_ADVICE } from "../core/safety.ts";
import { StampLine } from "./SourceBadge.tsx";
import { useObjectUrl } from "./useObjectUrl.ts";

const STAGES = ["Observe", "Understand", "Investigate", "Refine", "Decide"];

function stageIndex(inv: Investigation): number {
  if (inv.report) return 4;
  if (!inv.assessments.length) return 0;
  if (inv.results.length > 0) return 3;
  return inv.assessments[0].nextTest ? 2 : 1;
}

function Stepper({ inv }: { inv: Investigation }) {
  const at = stageIndex(inv);
  return (
    <ol className="stepper" aria-label="Investigation progress">
      {STAGES.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{s}</li>
      ))}
    </ol>
  );
}

function TestCard({ test, number, busy, onAnswer }: { test: DiagTest; number: number; busy: boolean; onAnswer: (a: Answer, note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <section className="test fade" aria-labelledby="test-title">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="eyebrow" style={{ margin: 0 }}>Diagnostic test {number} of up to {MAX_TESTS}</span>
        <span className={`badge ${test.safetyLevel}`}>Safety: {test.safetyLevel}</span>
      </div>
      <h3 id="test-title" style={{ marginTop: 10 }}>{test.title}</h3>
      <p>{test.instructions}</p>
      {test.tools.length > 0 && <p className="small"><b>You may need:</b> {test.tools.join(", ")}</p>}
      {test.expectedObservations.length > 0 && (
        <p className="small"><b>What to look for:</b> {test.expectedObservations.join("; ")}</p>
      )}
      <div className="q">{test.question}</div>
      {(test.ifYes || test.ifNo) && (
        <div className="meaning" style={{ marginBottom: 14 }}>
          <b>What the result means</b>
          {test.ifYes && <div><b>Yes:</b> {test.ifYes}</div>}
          {test.ifNo && <div><b>No:</b> {test.ifNo}</div>}
        </div>
      )}
      <label className="field" style={{ marginBottom: 12 }}>
        <span className="hint">Anything you noticed? (optional)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} style={{ minHeight: 60 }} />
      </label>
      <div className="answers">
        <button className="btn" disabled={busy} onClick={() => onAnswer("yes", note.trim())}>Yes</button>
        <button className="btn" disabled={busy} onClick={() => onAnswer("no", note.trim())}>No</button>
        <button className="btn ghost" disabled={busy} onClick={() => onAnswer("unable", note.trim())}>I could not perform this test</button>
      </div>
    </section>
  );
}

export function Workspace(props: {
  inv: Investigation;
  route: Route;
  busy: string | null;
  onAnswer: (test: DiagTest, a: Answer, note: string) => void;
  onReport: () => void;
  onOpenReport: () => void;
}) {
  const { inv, busy } = props;
  const photo = useObjectUrl(inv.imageBlob);
  const a = latestAssessment(inv);
  const first = inv.assessments[0];

  if (inv.halted) {
    return (
      <div className="stack fade">
        <div className="stop" role="alert">
          <span className="eyebrow" style={{ color: "var(--danger)" }}>Investigation stopped for safety</span>
          <h2>Please do not continue this repair yourself.</h2>
          <p>{inv.halted}</p>
          <p><b>{PROFESSIONAL_ADVICE}</b></p>
          <p className="small">MEND will not give disassembly or repair instructions for this situation.</p>
        </div>
        {a && a.safetyWarnings.length > 0 && (
          <div className="notice warn"><b>Safety notes</b><ul>{a.safetyWarnings.map((w) => <li key={w}>{w}</li>)}</ul></div>
        )}
      </div>
    );
  }

  const testNumber = inv.results.length + 1;
  const confirmed = inv.results.filter((r) => r.answer !== "unable");

  return (
    <div className="fade">
      <Stepper inv={inv} />
      <div className="row" style={{ marginBottom: 16, alignItems: "flex-start" }}>
        {photo && <img src={photo} alt="The object under investigation" style={{ width: 96, height: 96, objectFit: "cover", border: "1px solid var(--line)" }} />}
        <div style={{ flex: 1, minWidth: 200 }}>
          <span className="eyebrow" style={{ margin: 0 }}>{a?.object.category || "Investigation"}</span>
          <h2 style={{ marginBottom: 4 }}>{a?.object.name || inv.objectName || "Your object"}</h2>
          <div className="small muted">{[inv.brand, inv.model].filter(Boolean).join(" · ")}</div>
        </div>
      </div>

      {busy && <div className="busy" role="status" aria-live="polite"><span className="spin" />{busy}</div>}

      {a && (
        <div className="work">
          <div className="stack">
            {a.summary && <div className="card"><p style={{ margin: 0 }}>{a.summary}</p></div>}

            <div className="card evidence">
              <h3>Seen in the photo <span className="badge">Observed</span></h3>
              {first && first.observations.length ? <ul>{first.observations.map((o) => <li key={o}>{o}</li>)}</ul> : <p className="muted small">{inv.imageBlob ? "No visible damage was reported from the photo." : "No photo was provided."}</p>}
            </div>

            <div className="card evidence">
              <h3>You reported <span className="badge">User-reported</span></h3>
              <ul>
                <li>{inv.description}</li>
                {inv.symptoms && <li>Symptoms: {inv.symptoms}</li>}
                {inv.startedWhen && <li>Started: {inv.startedWhen}</li>}
              </ul>
            </div>

            <div className="card evidence">
              <h3>Possible causes <span className="badge medium">Hypotheses, not diagnoses</span></h3>
              {a.possibleCauses.length === 0 && <p className="muted small">No causes could be proposed yet.</p>}
              {a.possibleCauses.map((c) => (
                <div className="cause" key={c.cause}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <b>{c.cause}</b>
                    <span className={`badge ${c.confidence === "high" ? "high" : c.confidence === "medium" ? "medium" : "low"}`}>{c.confidence} confidence</span>
                  </div>
                  <div>{c.reason}</div>
                  {c.evidence.length > 0 && <div className="ev">Evidence: {c.evidence.join("; ")}</div>}
                </div>
              ))}
            </div>

            <div className="card evidence">
              <h3>Confirmed by your tests <span className="badge low">Your results</span></h3>
              {confirmed.length === 0 ? <p className="muted small">Nothing confirmed yet. Every cause above is still a hypothesis.</p> : (
                <ul>{confirmed.map((r) => <li key={r.testId}>{r.question} <b>{ANSWER_LABEL[r.answer]}</b>{r.note ? ` (${r.note})` : ""}</li>)}</ul>
              )}
            </div>

            <div className="card evidence">
              <h3>Still unknown</h3>
              {a.missingInformation.length ? <ul>{a.missingInformation.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="muted small">Nothing specific listed.</p>}
            </div>

            {a.safetyWarnings.length > 0 && (
              <div className="notice warn"><b>Safety</b><ul>{a.safetyWarnings.map((w) => <li key={w}>{w}</li>)}</ul></div>
            )}
          </div>

          <div className="stack">
            {a.nextTest && !inv.report ? (
              <TestCard key={a.nextTest.id} test={a.nextTest} number={testNumber} busy={Boolean(busy)} onAnswer={(ans, note) => props.onAnswer(a.nextTest as DiagTest, ans, note)} />
            ) : (
              <div className="card">
                <h3>{inv.report ? "Report ready" : "Enough evidence collected"}</h3>
                <p className="muted">{inv.report ? "Your diagnostic report is saved. You can reopen it any time." : "MEND has no further useful test to suggest. Generate your report to see likely causes, repair options and whether repair is worthwhile."}</p>
                {inv.report
                  ? <button className="btn" onClick={props.onOpenReport}>Open report</button>
                  : <button className="btn" disabled={Boolean(busy)} onClick={props.onReport}>Generate repair report</button>}
              </div>
            )}

            {a.nextTest && !inv.report && inv.results.length > 0 && (
              <button className="btn ghost" disabled={Boolean(busy)} onClick={props.onReport}>Skip remaining tests and generate report</button>
            )}
            {inv.report && a.nextTest && <button className="btn" onClick={props.onOpenReport}>Open report</button>}

            <div className="card">
              <h3>How this assessment evolved</h3>
              <ol className="log">
                {inv.assessments.map((as, i) => {
                  const result = i > 0 ? inv.results[i - 1] : null;
                  const stamp = inv.assessmentStamps[i];
                  return (
                    <li key={i}>
                      <b>{i === 0 ? "Initial assessment" : `After test ${i}`}</b>
                      {result && <div className="small">{result.title}: <b>{ANSWER_LABEL[result.answer]}</b></div>}
                      {as.changeReason && <div className="small">{as.changeReason}</div>}
                      <div className="small muted">Leading cause: {as.possibleCauses[0]?.cause ?? "none"}</div>
                      {stamp && <StampLine stamp={stamp} />}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
