import test from "node:test";
import assert from "node:assert/strict";
import { regularizationWindowError } from "./regularizationWindow.js";

test("only the previous seven India calendar dates are eligible", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  for (const date of ["2026-12-11", "2026-12-12", "2026-12-17"])
    assert.equal(regularizationWindowError(date, now), "", date);
  for (const date of ["2026-12-10", "2026-12-18", "2026-12-19", "", "2026-02-30"])
    assert.notEqual(regularizationWindowError(date, now), "", date);
});

test("the oldest eligible day expires at India midnight, regardless of browser timezone", () => {
  assert.equal(regularizationWindowError("2026-12-10", new Date("2026-12-17T18:29:59Z")), "");
  assert.notEqual(regularizationWindowError("2026-12-10", new Date("2026-12-17T18:30:00Z")), "");
});

test("calendar arithmetic works across month, year and leap-day boundaries", () => {
  assert.equal(regularizationWindowError("2026-12-26", new Date("2027-01-02T12:00:00Z")), "");
  assert.notEqual(regularizationWindowError("2026-12-24", new Date("2027-01-01T12:00:00Z")), "");
  assert.equal(regularizationWindowError("2028-02-29", new Date("2028-03-07T12:00:00Z")), "");
});

test("payroll completion closes corrections without extending the seven-day window", () => {
  assert.equal(regularizationWindowError("2026-12-24", new Date("2026-12-25T12:00:00Z")), "");
  assert.equal(regularizationWindowError("2026-12-24", new Date("2026-12-26T12:00:00Z")), "");
  assert.notEqual(regularizationWindowError("2026-12-24", new Date("2026-12-26T12:00:00Z"), true), "");
  assert.equal(regularizationWindowError("2026-12-26", new Date("2026-12-27T12:00:00Z")), "");
});

test("unprocessed or failed payroll leaves eligible dates open, while old dates still expire",()=>{
 assert.equal(regularizationWindowError("2026-12-25",new Date("2026-12-28T12:00:00Z"),false),"");
 assert.notEqual(regularizationWindowError("2026-12-20",new Date("2026-12-28T12:00:00Z"),false),"");
});
