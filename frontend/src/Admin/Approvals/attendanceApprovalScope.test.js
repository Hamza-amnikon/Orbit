import test from "node:test";
import assert from "node:assert/strict";
import { isVisibleApproval, canDecideAttendance } from "./attendanceApprovalScope.js";

const request = { employeeId: 30, currentApproverId: 1, requestType: "Attendance Regularization", status: "Pending", canAct: true };

test("verified admin scope includes attendance assigned to another approver", () => {
    assert.equal(isVisibleApproval(request, 41, true, true), true);
    assert.equal(isVisibleApproval({ ...request, status: "Approved" }, 41, true, true), true);
    assert.equal(isVisibleApproval({ ...request, status: "Rejected" }, 41, true, true), true);
});
test("admin attendance scope never includes leave or expands general approvals", () => {
    assert.equal(isVisibleApproval({ ...request, requestType: "Leave" }, 41, true, true), false);
    assert.equal(isVisibleApproval(request, 41, false, true), false);
});
test("normal approver sees assigned requests only", () => {
    assert.equal(isVisibleApproval(request, 1, true, false), true);
    assert.equal(isVisibleApproval(request, 2, true, false), false);
    assert.equal(isVisibleApproval(request, null, true, true), false);
});
test("admin actions require both server authorization and page permission", () => {
    assert.equal(canDecideAttendance(request, 41, true), true);
    assert.equal(canDecideAttendance({ ...request, canAct: false }, 41, true), false);
    assert.equal(canDecideAttendance({ ...request, canAct: undefined }, 41, true), false);
    assert.equal(canDecideAttendance(request, 41, false), false);
});
test("self decisions and completed requests are read only", () => {
    assert.equal(canDecideAttendance(request, 30, true), false);
    assert.equal(canDecideAttendance({ ...request, status: "Approved" }, 41, true), false);
    assert.equal(canDecideAttendance({ ...request, status: "Rejected" }, 41, true), false);
});
test("attendance actions never authorize a different request type", () => {
    assert.equal(canDecideAttendance({ ...request, requestType: "Leave" }, 41, true), false);
});
