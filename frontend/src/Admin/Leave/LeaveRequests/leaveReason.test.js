import test from "node:test";
import assert from "node:assert/strict";
import { splitLeaveReason } from "./leaveReason.js";

test("separates persisted admin audit from Ibrahim's exact request reason", () => {
  const audit = "[Admin leave exception; authorized by EmployeeId 41; UTC 2026-12-23T08:51:02.2662810Z] Backdated request authorized.";
  assert.deepEqual(splitLeaveReason(audit + " | Request: Going for Umrah. Added by admin."),
    { reason: "Going for Umrah. Added by admin.", auditDetails: audit });
});
test("preserves ordinary reasons and empty values", () => {
  for (const reason of ["Personal travel", "Reason | Request: literal text", ""]) {
    assert.deepEqual(splitLeaveReason(reason), { reason, auditDetails: "" });
  }
  assert.deepEqual(splitLeaveReason(null), { reason: "", auditDetails: "" });
});
test("does not hide malformed or unrelated audit-like text", () => {
  const reason = "[Admin leave exception; incomplete] Original text";
  assert.deepEqual(splitLeaveReason(reason), { reason, auditDetails: "" });
});
test("preserves multiline reasons and their contents", () => {
  const audit = "[Admin leave exception; authorized by EmployeeId 41; UTC 2026-12-23T08:51:02Z] Late submission.";
  const reason = "Travel\nResponsibilities handed over.";
  assert.deepEqual(splitLeaveReason(audit + " | Request: " + reason), { reason, auditDetails: audit });
});
