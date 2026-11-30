# MEND — give broken things a second chance

MEND is a repair investigation assistant. You photograph something broken and describe what happened. MEND separates what it can **see** from what you **reported**, proposes possible causes with evidence, and walks you through one safe Yes/No test at a time. After each answer it updates its hypotheses and explains why they changed. At the end it writes a structured diagnostic report.

It is not a chatbot, and it never presents a hypothesis as a diagnosis.

Built for **Google #BuildHybridAI 2026** on **Firebase AI Logic hybrid inference** (web / Chrome). Licence: Apache-2.0.

## How Firebase AI Logic is used

All AI calls go through the Firebase AI Logic JS SDK (`firebase/ai`) in `src/ai/hybrid.ts`:

| MEND mode | SDK mode | Behaviour |
|---|---|---|
| Auto (default) | `InferenceMode.PREFER_ON_DEVICE` | On-device Gemini Nano when available, otherwise Gemini in the cloud |
| Local only | `InferenceMode.ONLY_ON_DEVICE` | Never uses the cloud; fails with a clear message if the on-device model is unavailable |
| Cloud only | `InferenceMode.ONLY_IN_CLOUD` | Always the cloud |

- Structured output: every call uses a schema (`Schema.object(...)`), passed as `onDeviceParams.promptOptions.responseConstraint` for the device and `inCloudParams.generationConfig.responseSchema` for the cloud. Responses are then validated again in code (`src/core/normalize.ts`) before anything is rendered.
- Image input: the first assessment sends the photo (resized to 1024 px, re-encoded as JPEG, because on-device Gemini Nano accepts JPEG/PNG only). Follow-up calls are text-only and carry a compact summary, which also keeps them inside the on-device context window.
- The **"On device" / "In cloud"** badge on each step is read from `response.inferenceSource` returned by the SDK. It is never inferred or hard-coded.
- The Hybrid AI panel shows four separate things that are easy to confuse: availability, download state, initialisation, and the last real inference source.
- If on-device output is not valid JSON after one retry, Auto mode retries once in the cloud and labels that step "retry". Local only never falls back.
- **Cloud model:** `inCloudParams.model` is always set explicitly (`src/ai/hybrid.ts`). It defaults to `gemini-3.5-flash-lite` (the Firebase docs' default from SDK v13) and can be overridden with `VITE_CLOUD_MODEL`. This is required: Firebase JS SDK 12.x throws `Must provide a model name` when `inCloudParams` is supplied without a `model`, and the SDK's own built-in default is only used when `inCloudParams` is omitted entirely. (SDK 12.x's own built-in default, `gemini-2.5-flash-lite`, now returns HTTP 404 "no longer available to new users", so it is not used.) If the model is not available to your API key, set `VITE_CLOUD_MODEL` to another current Gemini model.
- **Firebase App Check** is initialised with reCAPTCHA Enterprise (debug token in local development).

## Privacy: what leaves your device

- **Local only:** nothing is sent for inference.
- **Auto:** if the on-device model handles the request, nothing is sent. If it cannot (model missing, image input unsupported, hardware, output unusable), the text and the photo for that request are sent to Google's Gemini API through Firebase AI Logic. The badge tells you which happened.
- **Cloud only:** text and photo are always sent.
- Investigations, photos and reports are stored only in your browser (IndexedDB). There is no MEND server and no account.
- MEND makes no claim beyond this. Google's own terms govern the cloud API.

## Safety

- Hazard phrases (swollen or leaking battery, smoke, sparks, burning smell, gas, electric shock, melted parts) **stop the investigation** before any model is called. MEND shows a warning, says not to continue, and recommends a professional.
- A model-proposed test rated high risk is never shown; the workflow stops instead.
- Battery and mains warnings are added by plain code, so the model cannot remove them.
- Tests are capped at 6 and repeated questions are filtered out in code.
- MEND does not invent part numbers, prices or manufacturer instructions.

## Run it locally (Windows, Node 20+)

```bat
npm install
copy .env.example .env.local
```

Fill `.env.local` from Firebase console → Project settings → Your apps → Web app. Then:

```bat
npm run dev
```

Open http://localhost:5173 in Chrome.

### Firebase console steps (one time)

1. Create (or reuse) a Firebase project and add a **Web app**. Copy its config into `.env.local`.
2. **Build → AI Logic → Get started**, choose the **Gemini Developer API**, and enable it.
3. **App Check → Apps → your web app → reCAPTCHA Enterprise**: create a key, then put it in `VITE_RECAPTCHA_ENTERPRISE_KEY` (used by the deployed site). Add your hosting domain to the key.
4. **Local development uses an App Check debug token.** On first run the browser console prints `App Check debug token: …`. Register it in App Check → your app → *Manage debug tokens*. Never add `localhost` to the reCAPTCHA key's domains.
5. Optional: turn on App Check **enforcement** for AI Logic once the site works.

### Enable on-device inference in Chrome (desktop)

- Chrome 139 or newer, desktop only.
- Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, then relaunch. Image input needs this flag.
- Open the **Hybrid AI** panel in MEND and press **Download / initialise on-device model**. The download can take several minutes.
- Check `chrome://on-device-internals` for model status and device eligibility. Typical requirements: about 22 GB free disk and a GPU with more than 4 GB VRAM, or 16 GB RAM and 4+ CPU cores.
- On-device limits: single-turn text plus JPEG/PNG images, no tools, ~9k token context.

If the device cannot run Gemini Nano, MEND still works: Auto mode uses the cloud and says so.

## Testing instructions for judges

1. Open the hosted app in desktop Chrome. Expand **Hybrid AI** and press **Run hybrid self-test**. Note the badge (`On device` or `In cloud`) and what the availability rows say.
2. Click **Start a repair investigation**. Add a photo of anything (or none), then describe a problem, for example: *"My wireless headphones have no sound in the left earcup. It started after I dropped them. The right side is fine."*
3. Read the assessment: what was **seen**, what you **reported**, causes marked as hypotheses, and what is still unknown.
4. Answer the diagnostic test with Yes / No / "could not perform". Watch **How this assessment evolved**: it states why the causes changed.
5. Generate the report and use **Print or save as PDF**.
6. Safety check: start a new investigation and write *"my power bank is swollen"*. The investigation stops immediately and no AI call is made.
7. Switch the mode to **Local only** and run the self-test. With no on-device model it fails with an explicit message instead of falling back to the cloud.
8. Refresh the page: investigations and reports persist.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build into `dist/` |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests for the diagnostic engine (needs Node 22.6+) |

## Deploy to Firebase Hosting

```bat
npm install -g firebase-tools
firebase login
firebase use --add
npm run build
firebase deploy --only hosting
```

Set `VITE_*` values (including `VITE_RECAPTCHA_ENTERPRISE_KEY`) in `.env.local` **before** `npm run build`; Vite bakes them in.

## Project layout

```
src/core/        Pure logic, unit-tested: types, validation, safety rules, test selection
src/ai/          Firebase AI Logic hybrid client, schemas, prompts, call pipeline
src/services/    IndexedDB storage, image processing
src/components/  UI
tests/           Node tests for src/core
```

## Known limitations

- On-device Gemini Nano availability depends on the device and Chrome. Many machines will use the cloud.
- A photo cannot reveal internal electrical faults; MEND says so and treats everything as a hypothesis.
- The first assessment is the only call that sees the photo. Later calls rely on the observations extracted from it.
- Small on-device models can produce weaker diagnoses than the cloud model. MEND validates output and may retry in the cloud (in Auto mode only), and it labels every step.
- Safety phrase matching is keyword-based and English-only. It is a safety net, not a guarantee.
- Hosted rooms, accounts and sharing are out of scope: all data stays in the browser.

## Licence

Apache-2.0. See `LICENSE`.
