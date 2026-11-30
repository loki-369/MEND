import { useState } from "react";
import type { Investigation } from "../core/types.ts";
import { useObjectUrl } from "./useObjectUrl.ts";

function Row({ inv, onOpen, onDelete }: { inv: Investigation; onOpen: (i: Investigation) => void; onDelete: (i: Investigation) => void }) {
  const url = useObjectUrl(inv.imageBlob);
  const [confirm, setConfirm] = useState(false);
  const name = inv.assessments[0]?.object.name || inv.objectName || "Untitled investigation";
  const status = inv.halted ? "Stopped for safety" : inv.report ? "Report ready" : inv.assessments.length ? `${inv.results.length} test${inv.results.length === 1 ? "" : "s"} done` : "Not assessed yet";
  return (
    <li>
      {url ? <img className="thumb" src={url} alt="" /> : <div className="thumb">no photo</div>}
      <div>
        <b>{name}</b>
        <div className="small muted">{status} · {new Date(inv.updatedAt).toLocaleString()}</div>
      </div>
      <div className="row">
        <button className="btn small" onClick={() => onOpen(inv)}>{inv.report ? "Open report" : "Open"}</button>
        {confirm ? (
          <button className="btn small danger" onClick={() => onDelete(inv)}>Confirm delete</button>
        ) : (
          <button className="btn small ghost" onClick={() => setConfirm(true)} aria-label={`Delete ${name}`}>Delete</button>
        )}
      </div>
    </li>
  );
}

export function History({ list, onOpen, onDelete }: { list: Investigation[]; onOpen: (i: Investigation) => void; onDelete: (i: Investigation) => void }) {
  if (list.length === 0) return <p className="muted">Nothing here yet. Your investigations and reports are saved in this browser so you can come back to them.</p>;
  return <ul className="hist">{list.map((i) => <Row key={i.id} inv={i} onOpen={onOpen} onDelete={onDelete} />)}</ul>;
}
