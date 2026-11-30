import type { Investigation } from "../core/types.ts";
import { ANSWER_LABEL, latestAssessment } from "../core/investigation.ts";
import { SourceBadge } from "./SourceBadge.tsx";
import { useObjectUrl } from "./useObjectUrl.ts";

const REPAIR_LABEL = {
  likely_repairable: "Likely repairable",
  uncertain: "Uncertain",
  likely_not_worth_repairing: "Likely not worth repairing",
} as const;

const list = (xs: string[], empty = "None noted.") => (xs.length ? <ul>{xs.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted">{empty}</p>);

export function ReportView({ inv, onBack }: { inv: Investigation; onBack: () => void }) {
  const photo = useObjectUrl(inv.imageBlob);
  const r = inv.report;
  const a = latestAssessment(inv);
  if (!r) return null;
  const b = r.body;
  const stillUnknown = a?.missingInformation ?? [];

  return (
    <div className="fade">
      <div className="row no-print" style={{ marginBottom: 16 }}>
        <button className="btn ghost small" onClick={onBack}>Back to investigation</button>
        <button className="btn small" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article className="report">
        <header>
          <div>
            <span className="eyebrow" style={{ margin: 0 }}>MEND · Repair diagnostic report</span>
            <h2 style={{ margin: 0 }}>{a?.object.name || inv.objectName || "Object"}</h2>
          </div>
          <div className="small muted" style={{ textAlign: "right" }}>
            {new Date(r.createdAt).toLocaleString()}<br />
            Report generated <SourceBadge source={r.source} route="auto" />
          </div>
        </header>

        {photo && <img className="photo" src={photo} alt="Photo of the object" />}

        <h3>1. Object identification</h3>
        <p>{b.objectIdentification || a?.object.name}{[inv.brand, inv.model].filter(Boolean).length ? ` (${[inv.brand, inv.model].filter(Boolean).join(" ")})` : ""}</p>

        <h3>2. Reported problem</h3>
        <p>{b.reportedProblem || inv.description}</p>

        <h3>3. Observed evidence</h3>
        {list(b.observedEvidence, "No directly observable damage was reported.")}

        <h3>4–5. Tests performed and results</h3>
        {inv.results.length === 0 ? <p className="muted">No diagnostic tests were performed. Findings below rest on the photo and your description only.</p> : (
          <table>
            <thead><tr><th>#</th><th>Test</th><th>Question</th><th>Result</th></tr></thead>
            <tbody>
              {inv.results.map((t, i) => (
                <tr key={t.testId + i}><td>{i + 1}</td><td>{t.title}</td><td>{t.question}</td><td>{ANSWER_LABEL[t.answer]}{t.note ? ` — ${t.note}` : ""}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>6. Most likely causes (hypotheses)</h3>
        {b.mostLikelyCauses.length === 0 ? <p className="muted">No cause could be established.</p> : (
          <ol>{b.mostLikelyCauses.map((c) => <li key={c.cause}><b>{c.cause}</b> — {c.confidence} confidence. {c.why}</li>)}</ol>
        )}

        <h3>7. Confidence and uncertainty</h3>
        <p>{b.confidenceNote || "These causes are possibilities, not confirmed diagnoses."}</p>
        {stillUnknown.length > 0 && <><p className="small muted" style={{ marginBottom: 4 }}>Still unknown:</p>{list(stillUnknown)}</>}

        <h3>8. Suggested repair</h3>
        <p>{b.suggestedRepair || "No repair could be suggested from the available evidence."}</p>

        <h3>9. Tools and materials</h3>
        {list(b.toolsAndMaterials, "None identified.")}

        <h3>10. Difficulty</h3>
        <p style={{ textTransform: "capitalize" }}>{b.difficulty}</p>

        <h3>11. Safety warnings</h3>
        {list(b.safetyWarnings)}

        <h3>12. Professional assistance</h3>
        <p><b>{b.professionalHelp.recommended ? "Recommended." : "Not specifically recommended."}</b> {b.professionalHelp.why}</p>

        <h3>13. Repairability assessment</h3>
        <p><b>{REPAIR_LABEL[b.repairability]}.</b> {b.repairabilityReason}</p>

        <h3>14. Recommended next action</h3>
        <p>{b.recommendedNextAction || "Review the possible causes and decide whether to seek professional help."}</p>

        <footer className="foot">
          MEND provides AI-generated possibilities, not verified diagnoses. It does not provide part numbers, prices or manufacturer instructions. Test results above are the answers you gave. Stored only in your browser.
        </footer>
      </article>
    </div>
  );
}
