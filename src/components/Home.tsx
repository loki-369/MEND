import type { Investigation } from "../core/types.ts";
import { History } from "./History.tsx";

const STEPS: [string, string][] = [
  ["Observe", "Photograph the problem and describe what happened."],
  ["Understand", "MEND separates what it can see from what you reported, and lists possible causes with evidence."],
  ["Investigate", "You run one safe, simple test at a time and answer Yes or No."],
  ["Refine", "Each answer updates the causes. Less likely ones drop away, and MEND explains why."],
  ["Decide", "A structured report tells you what is likely, what to do, and whether repair is worthwhile."],
];

export function Home({ onStart, list, onOpen, onDelete }: { onStart: () => void; list: Investigation[]; onOpen: (i: Investigation) => void; onDelete: (i: Investigation) => void }) {
  return (
    <div className="fade">
      <section className="hero">
        <div>
          <span className="eyebrow">Repair intelligence</span>
          <h1>Give broken things a second chance.</h1>
          <p className="lead">Before you replace it, find out what is actually wrong. MEND guides you through a short, safe investigation and tells you honestly what it knows, what it suspects, and what it cannot tell.</p>
          <button className="btn" onClick={onStart}>Start a repair investigation</button>
          <p className="small muted" style={{ marginTop: 14 }}>Runs on Firebase AI Logic hybrid inference: on your device when your browser supports it, in the cloud when it does not. Every answer shows where it really ran.</p>
        </div>
        <aside className="hero-art" aria-label="How MEND works">
          <ol className="steps">
            {STEPS.map(([t, d]) => (
              <li key={t}><div><b>{t}</b><span>{d}</span></div></li>
            ))}
          </ol>
        </aside>
      </section>

      <section className="section">
        <div className="grid3">
          <div><h3>Not a chatbot</h3><p className="muted">A structured investigation: evidence, hypotheses, tests, and a report. Hypotheses are never presented as diagnoses.</p></div>
          <div><h3>Safety first</h3><p className="muted">Swollen batteries, smoke, mains faults and gas stop the investigation immediately and point you to a professional.</p></div>
          <div><h3>Honest about where it runs</h3><p className="muted">The on-device or cloud label comes straight from the SDK. In Local only mode, nothing is sent for inference.</p></div>
        </div>
      </section>

      <section className="section">
        <h2>Your investigations</h2>
        <History list={list} onOpen={onOpen} onDelete={onDelete} />
      </section>
    </div>
  );
}
