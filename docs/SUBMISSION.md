# Devpost write-up and demo script (edit before submitting)

## One-line pitch
MEND turns "it's broken" into a short, safe, evidence-based repair investigation, using Firebase AI Logic hybrid inference so the AI runs on your device when it can and in the cloud when it must.

## Inspiration
People replace things they could have repaired because they do not know what is wrong or where to start. Advice is scattered across videos and forums, and a general chatbot tends to give a confident answer it cannot actually justify.

## What it does
- You photograph a broken object and describe it.
- MEND separates **observed** damage, **user-reported** symptoms, **possible causes** (hypotheses) and **unknowns**.
- It proposes one safe Yes/No diagnostic test at a time. Each answer updates the causes and MEND explains what changed and why.
- It stops immediately for hazards (swollen batteries, smoke, gas, mains shock) and recommends a professional.
- It produces a structured diagnostic report you can print.

## How we used Firebase AI Logic
- `getAI` with the Gemini Developer API backend and `getGenerativeModel` in hybrid mode: `PREFER_ON_DEVICE` (Auto), `ONLY_ON_DEVICE` (Local only), `ONLY_IN_CLOUD` (Cloud only).
- Schema-constrained JSON on both routes (`responseConstraint` on device, `responseSchema` in cloud), validated again in code.
- Multimodal first request (resized JPEG); compact text-only follow-ups for the small on-device context window.
- The visible source badge is read from `response.inferenceSource`.
- Firebase App Check with reCAPTCHA Enterprise.

## Honest limits
(See README "Known limitations".) On-device availability depends on device and Chrome. In Auto mode, a request the device cannot handle goes to the cloud, and the UI says so on that step.

## Sample data disclosure
State in the video/description which object and description you used.

## Demo script (target 2:40, record real inference, do not speed up AI steps without saying so)
0:00 Problem in one sentence: people throw away repairable things.
0:15 Open the Hybrid AI panel: show availability, download state, initialisation, last source. Run the self-test. Show the real badge.
0:35 Start an investigation: photo of the object and a one-sentence problem.
0:55 Assessment appears: point at Seen / You reported / Possible causes (hypotheses) / Unknown.
1:20 Answer the first test. Show the assessment evolving: the changed causes and the reason.
1:50 Answer a second test, then generate the report.
2:10 Show the report and the print button.
2:20 Type "my power bank is swollen" in a new investigation: safety stop, no AI call.
2:35 Close: MEND's mission, one line.
