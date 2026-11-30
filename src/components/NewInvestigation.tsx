import { useEffect, useRef, useState } from "react";
import { toJpeg, validateImage, ACCEPTED } from "../services/image.ts";

export interface NewForm {
  objectName: string;
  brand: string;
  model: string;
  description: string;
  symptoms: string;
  startedWhen: string;
  image: Blob | null;
}

export function NewInvestigation({ onSubmit, disabled }: { onSubmit: (f: NewForm) => void; disabled: boolean }) {
  const [f, setF] = useState({ objectName: "", brand: "", model: "", description: "", symptoms: "", startedWhen: "" });
  const [image, setImage] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imgErr, setImgErr] = useState("");
  const [processing, setProcessing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!image) { setPreview(null); return; }
    const u = URL.createObjectURL(image);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [image]);

  async function pick(file: File | undefined) {
    if (!file) return;
    const err = validateImage(file);
    if (err) { setImgErr(err); return; }
    setImgErr("");
    setProcessing(true);
    try {
      setImage(await toJpeg(file));
    } catch (e) {
      setImgErr(e instanceof Error ? e.message : "Could not read that image.");
    } finally {
      setProcessing(false);
      if (input.current) input.current.value = "";
    }
  }

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ready = f.description.trim().length >= 8 && !processing && !disabled;

  return (
    <form
      className="stack fade"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSubmit({ ...f, description: f.description.trim(), image });
      }}
    >
      <div>
        <span className="eyebrow">Step 1 · Observe</span>
        <h2>What broke?</h2>
        <p className="muted">A clear photo and an honest description give MEND the best starting evidence. A photo cannot show faults inside an object, so your description matters just as much.</p>
      </div>

      <div className="drop">
        {preview ? (
          <>
            <img src={preview} alt="Preview of the object you selected" />
            <div className="row" style={{ justifyContent: "center" }}>
              <button type="button" className="btn small ghost" onClick={() => input.current?.click()}>Replace photo</button>
              <button type="button" className="btn small danger" onClick={() => setImage(null)}>Remove</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ marginBottom: 12 }}>{processing ? "Preparing image…" : "Add a photo of the broken object (JPEG, PNG or WebP, up to 10 MB)"}</p>
            <button type="button" className="btn ghost" onClick={() => input.current?.click()} disabled={processing}>Choose or take a photo</button>
          </>
        )}
        <input ref={input} className="sr" type="file" accept={ACCEPTED.join(",")} capture="environment" onChange={(e) => void pick(e.target.files?.[0])} aria-label="Photo of the broken object" />
        {imgErr && <div className="notice danger" role="alert" style={{ marginTop: 12 }}>{imgErr}</div>}
        <p className="small muted" style={{ margin: "12px 0 0" }}>Photos are resized to 1024 px and saved only in this browser. They leave your device only if the cloud handles a request (see the Hybrid AI panel).</p>
      </div>

      <label className="field">What is it? <span className="hint">Optional. For example "wireless headphones".</span>
        <input type="text" value={f.objectName} onChange={set("objectName")} maxLength={80} />
      </label>
      <div className="grid2">
        <label className="field">Brand <span className="hint">Optional</span><input type="text" value={f.brand} onChange={set("brand")} maxLength={60} /></label>
        <label className="field">Model <span className="hint">Optional</span><input type="text" value={f.model} onChange={set("model")} maxLength={60} /></label>
      </div>
      <label className="field">What happened? <span className="hint">Required. At least a sentence.</span>
        <textarea value={f.description} onChange={set("description")} maxLength={1200} required />
      </label>
      <label className="field">What are the symptoms? <span className="hint">What does it do or not do? Sounds, smells, lights, error messages.</span>
        <textarea value={f.symptoms} onChange={set("symptoms")} maxLength={800} />
      </label>
      <label className="field">When did the problem start?
        <input type="text" value={f.startedWhen} onChange={set("startedWhen")} maxLength={120} placeholder="For example: after I dropped it last week" />
      </label>

      <div className="row">
        <button className="btn" type="submit" disabled={!ready}>{disabled ? "Working…" : "Begin investigation"}</button>
        {!ready && f.description.trim().length < 8 && <span className="small muted">Describe what happened to continue.</span>}
      </div>
    </form>
  );
}
