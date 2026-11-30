import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJson, toAssessment, toReportBody } from "../src/core/normalize.ts";
import { severeHazard, standingWarnings, mergeWarnings } from "../src/core/safety.ts";
import { isRepeat, resolveNext, compactContext, MAX_TESTS } from "../src/core/investigation.ts";
import type { Investigation, TestResult } from "../src/core/types.ts";

const goodTest = {
  id: "test_01", title: "Try another device", instructions: "Connect to a phone", tools: [], safetyLevel: "low",
  question: "Does the left side still have no sound?", ifYes: "Fault is in the headphones", ifNo: "Source issue", expectedObservations: [],
};
const mk = (over: Partial<Investigation> = {}): Investigation => ({
  id: "x", createdAt: 0, updatedAt: 0, objectName: "Headphones", brand: "Acme", model: "H1", description: "Left side silent",
  symptoms: "no sound left", startedWhen: "yesterday", imageBlob: null, imageType: "", assessments: [], assessmentStamps: [],
  results: [], report: null, halted: null, ...over,
});
const res = (title: string, question: string): TestResult => ({ testId: "t", title, question, answer: "yes", note: "", at: 0 });

test("extractJson handles fences and prose", () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Sure! {"a":2} hope that helps'), { a: 2 });
  assert.throws(() => extractJson("no json here"));
});

test("toAssessment survives garbage and fills defaults", () => {
  const a = toAssessment("nope", 1);
  assert.equal(a.object.name, "Unidentified object");
  assert.equal(a.possibleCauses.length, 0);
  assert.equal(a.nextTest, null);
  assert.equal(a.readyForReport, true);
});

test("toAssessment normalises enums and drops bad causes", () => {
  const a = toAssessment(
    { object: { name: "Headphones", category: "electronics" }, possibleCauses: [{ cause: "Cable", confidence: "HIGH", reason: "r", evidence: ["e"] }, { cause: "" }, 5],
      nextTest: { ...goodTest, safetyLevel: "weird", id: "" } }, 1);
  assert.equal(a.possibleCauses.length, 1);
  assert.equal(a.possibleCauses[0].confidence, "high");
  assert.equal(a.nextTest?.safetyLevel, "low");
  assert.equal(a.nextTest?.id, "test_01");
  assert.equal(a.readyForReport, false);
});

test("nextTest without a question is rejected", () => {
  const a = toAssessment({ nextTest: { ...goodTest, question: "" } }, 1);
  assert.equal(a.nextTest, null);
});

test("toReportBody defaults are safe", () => {
  const r = toReportBody({ difficulty: "impossible", repairability: "???", professionalHelp: { recommended: "yes" } });
  assert.equal(r.difficulty, "moderate");
  assert.equal(r.repairability, "uncertain");
  assert.equal(r.professionalHelp.recommended, false);
});

test("severe hazards halt the workflow", () => {
  assert.ok(severeHazard("my power bank is swollen"));
  assert.ok(severeHazard("there was smoke and a burning smell"));
  assert.ok(severeHazard("I smell gas near the cooker"));
  assert.ok(severeHazard("I got an electric shock"));
  assert.equal(severeHazard("left earcup has no sound"), null);
});

test("standing warnings are added by code, not by the model", () => {
  assert.ok(standingWarnings("my phone will not charge").some((w) => /Batteries/.test(w)));
  assert.ok(standingWarnings("kettle will not heat").some((w) => /Mains/.test(w)));
  assert.ok(standingWarnings("a shoe sole came off").length >= 1);
  const merged = mergeWarnings(["Unplug it."], ["unplug it!", "Wear gloves"]);
  assert.equal(merged.length, 2);
});

test("repeat tests are detected, different tests are not", () => {
  const prev = [res("Try another device", "Does the left side still have no sound on another device?")];
  assert.equal(isRepeat({ ...goodTest, title: "Test on another device", question: "Is the left side still silent on another device?" }, prev), true);
  assert.equal(isRepeat({ ...goodTest, title: "Inspect the cable", question: "Is the cable visibly frayed or kinked?" }, prev), false);
});

test("resolveNext: repeat -> ready for report; cap; high risk halts", () => {
  const a = toAssessment({ object: { name: "H", category: "e" }, nextTest: goodTest }, 1);
  assert.equal(resolveNext(a, []).assessment.nextTest?.title, goodTest.title);
  const rep = resolveNext(a, [res(goodTest.title, goodTest.question)]);
  assert.equal(rep.assessment.nextTest, null);
  assert.equal(rep.assessment.readyForReport, true);
  const many = Array.from({ length: MAX_TESTS }, (_, i) => res(`unique${i} alpha${i}`, `question${i} beta${i}`));
  assert.equal(resolveNext(a, many).assessment.readyForReport, true);
  const risky = toAssessment({ nextTest: { ...goodTest, safetyLevel: "high" } }, 1);
  const h = resolveNext(risky, []);
  assert.ok(h.halt);
  assert.equal(h.assessment.nextTest, null);
  // Conditional model advice about smells or batteries must NOT halt: only the user's own words do.
  const advice = toAssessment({ summary: "Stop if the battery is swollen or emits a burning smell", safetyWarnings: ["Discontinue use if it becomes hot or emits a burning smell"], nextTest: goodTest }, 1);
  assert.equal(resolveNext(advice, []).halt, null);
  assert.equal(resolveNext(advice, []).assessment.nextTest?.title, goodTest.title);
});

test("compactContext keeps tests and hypotheses, stays short", () => {
  const a = toAssessment({ object: { name: "Headphones", category: "electronics" }, observations: ["frayed cable"],
    possibleCauses: [{ cause: "Cable fault", reason: "frayed", confidence: "medium", evidence: [] }], nextTest: goodTest }, 1);
  const inv = mk({ assessments: [a], results: [{ ...res("Try another device", "Does the left side still have no sound?"), answer: "no", note: "works on phone" }] });
  const c = compactContext(inv);
  assert.match(c, /Cable fault \[medium\]/);
  assert.match(c, /-> NO \(works on phone\)/);
  assert.match(c, /VISIBLE IN PHOTO: frayed cable/);
  assert.ok(c.length < 1500);
  const long = compactContext(mk({ description: "x".repeat(5000) }));
  assert.ok(long.length < 800);
});
