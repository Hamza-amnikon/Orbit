import test from "node:test";
import assert from "node:assert/strict";
import { isVisibleApproval, canDecideAttendance, canDecideSwap } from "./attendanceApprovalScope.js";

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

const swap = {employeeId:31,currentApproverId:1,requestType:"Weekly-off Swap",status:"Pending",canAct:true,canAdministerSwap:true,weekOffSwapDetails:{requesterEmployeeId:11,targetEmployeeId:31}};
test("verified swap administration exposes unassigned swaps in general approvals",()=>{
    assert.equal(isVisibleApproval(swap,41,false,false),true);
    assert.equal(isVisibleApproval({...swap,canAdministerSwap:false},41,false,false),false);
    assert.equal(isVisibleApproval(swap,41,true,true),false);
    assert.equal(isVisibleApproval({...swap,requestType:"Leave"},41,false,false),false);
});
test("swap actions require server authorization and cannot decide one's own swap",()=>{
    assert.equal(canDecideSwap(swap,41,true),true);
    assert.equal(canDecideSwap(swap,11,true),false);
    assert.equal(canDecideSwap(swap,31,true),false);
    assert.equal(canDecideSwap({...swap,canAct:false},41,true),false);
    assert.equal(canDecideSwap({...swap,status:"Approved"},41,true),false);
    assert.equal(canDecideSwap({...swap,weekOffSwapDetails:null},41,true),false);
    assert.equal(canDecideSwap(swap,41,false),false);
    assert.equal(canDecideSwap({...swap,requestType:"Leave"},41,true),false);
});
