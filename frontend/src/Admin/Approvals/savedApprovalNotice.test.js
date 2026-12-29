import test from "node:test";
import assert from "node:assert/strict";
import { savedApprovalNotice } from "./savedApprovalNotice.js";
const failure = { approvalRequestId: 1270, status: "Approved", callbackError: 'Callback returned HTTP 409: {"message":"Payroll covering a swap date has already been successfully generated; attendance cannot be changed."}' };
test("saved swap decisions explain the payroll lock without reporting approval failure", () => {
    const notice = savedApprovalNotice(failure, 1270, true);
    assert.equal(notice.title, "Approval saved; swap not applied");
    assert.match(notice.message, /Payroll covering a swap date/);
    assert.match(notice.message, /Do not submit the decision again/);
});
test("ordinary failures, pending decisions and other request responses never close the action", () => {
    assert.equal(savedApprovalNotice({ message: "Forbidden" }, 1270, true), null);
    assert.equal(savedApprovalNotice({ ...failure, status: "Pending" }, 1270), null);
    assert.equal(savedApprovalNotice(failure, 1271), null);
    assert.equal(savedApprovalNotice(failure, null), null);
});
test("raw callback details and malformed upstream content stay hidden", () => {
    for (const callbackError of ["https://internal/callback?token=secret", "Callback returned HTTP 500: <html>secret</html>", 'Callback returned HTTP 409: {"message":"https://internal?token=secret"}', 'Callback returned HTTP 409: {"message":42}', 'Callback returned HTTP 409: {broken}']) {
        const notice = savedApprovalNotice({ ...failure, callbackError }, 1270, true);
        assert.match(notice.message, /Contact an administrator/);
        assert.doesNotMatch(notice.message, /secret|<html>|internal/);
    }
});
test("saved rejection keeps the decision wording and does not imply a successful module update", () => {
    const notice = savedApprovalNotice({ ...failure, status: "Rejected" }, 1270);
    assert.equal(notice.title, "Rejection saved; update pending");
    assert.match(notice.message, /^Rejection was saved/);
});
