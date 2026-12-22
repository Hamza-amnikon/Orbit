import test from "node:test";
import assert from "node:assert/strict";
import { employeeShiftAssignments, assignedShiftForDate, isAssignedWeeklyOff, shiftWeeklyOffDays } from "./shiftAssignments.js";

const assignment = { shiftId: 1, employeeId: 7, azureEmployeeId: "SYN001", status: "Active",
    fromDate: "2026-11-02", toDate: "2027-01-03", weeklyOff1: "Saturday", weeklyOff2: "Sunday" };

test("weekly offs stop at the assignment end, including the year boundary", () => {
    assert.equal(isAssignedWeeklyOff("2027-01-03", [assignment]), true);
    assert.equal(isAssignedWeeklyOff("2027-01-09", [assignment]), false);
    assert.equal(isAssignedWeeklyOff("2027-02-06", [assignment]), false);
    assert.equal(isAssignedWeeklyOff("2026-11-01", [assignment]), false);
    assert.equal(isAssignedWeeklyOff("2026-12-30", [assignment]), false);
});
test("every February date remains unassigned when no February shift exists", () => {
    for (let day = 1; day <= 28; day++) assert.equal(isAssignedWeeklyOff(`2027-02-${String(day).padStart(2,"0")}`, [assignment]), false);
});
test("past and future assignments use their own weekly-off days", () => {
    const history = [{...assignment, toDate:"2026-12-31", weeklyOff1:"Tuesday", weeklyOff2:"Wednesday"},
        {...assignment, shiftId:2, fromDate:"2027-01-01", toDate:"2027-01-31", weeklyOff1:"Thursday", weeklyOff2:"Friday"}];
    assert.equal(isAssignedWeeklyOff("2026-12-22",history),true);
    assert.equal(isAssignedWeeklyOff("2026-12-26",history),false);
    assert.equal(isAssignedWeeklyOff("2027-01-01",history),true);
    assert.equal(isAssignedWeeklyOff("2027-01-05",history),false);
});
test("no assignment, missing dates and invalid dates never invent weekends", () => {
    for (const shifts of [[], [{weeklyOff1:"Saturday"}], [{...assignment,fromDate:"broken"}],
        [{...assignment,toDate:"2027-02-30"}], [{...assignment,status:"Inactive"}]]) {
        assert.equal(isAssignedWeeklyOff("2026-12-26",shifts),false);
    }
    assert.equal(assignedShiftForDate("not a date",[assignment]),null);
});
test("both date boundaries are inclusive, latest covering assignment wins", () => {
    assert.equal(assignedShiftForDate("2026-11-02",[assignment]),assignment);
    assert.equal(assignedShiftForDate("2027-01-03",[assignment]),assignment);
    const newer={...assignment,shiftId:2,fromDate:"2026-12-01",weeklyOff1:"Wednesday",weeklyOff2:"Thursday"};
    assert.equal(assignedShiftForDate("2026-12-22",[assignment,newer]),newer);
    assert.equal(assignedShiftForDate("2026-11-22",[assignment,newer]),assignment);
});
test("employee matching retains all periods and never matches a reused name", () => {
    const employee={employeeId:7,azureEmployeeId:"SYN001",employeeName:"Shared Name"};
    const rows=[assignment,{...assignment,shiftId:2,fromDate:"2027-02-01",toDate:"2027-02-28"},
        {...assignment,employeeId:99,azureEmployeeId:"OLD001",employeeName:"Shared Name"},
        {...assignment,status:"Inactive"}];
    assert.equal(employeeShiftAssignments(rows,employee).length,2);
    assert.deepEqual(employeeShiftAssignments(rows,{employeeName:"Shared Name"}),[]);
    assert.equal(employeeShiftAssignments(rows,{employeeId:7}).length,2);
});
test("PascalCase, weekday abbreviations and empty weekly offs are supported", () => {
    const pascal={ShiftId:5,EmployeeId:7,AzureEmployeeId:"SYN001",Status:"Active",
        FromDate:"2026-12-01T00:00:00",ToDate:"2027-01-03T00:00:00",WeeklyOff1:"Tues",WeeklyOff2:"Thurs"};
    assert.equal(employeeShiftAssignments([pascal],{EmployeeId:7,AzureEmployeeId:"SYN001"}).length,1);
    assert.equal(isAssignedWeeklyOff("2026-12-22",[pascal]),true);
    assert.deepEqual(shiftWeeklyOffDays({}),[]);
    assert.equal(isAssignedWeeklyOff("2026-12-26",[{...assignment,weeklyOff1:"",weeklyOff2:""}]),false);
});
test("calendar Date objects use the displayed local day in any timezone", () => {
    assert.equal(isAssignedWeeklyOff(new Date(2027,0,3),[assignment]),true);
    assert.equal(isAssignedWeeklyOff(new Date(2027,0,9),[assignment]),false);
});
test("direct weekly-off hints still require a covering dated assignment", () => {
    assert.equal(isAssignedWeeklyOff("2026-12-25",[assignment],["Friday"]),true);
    assert.equal(isAssignedWeeklyOff("2027-02-05",[assignment],["Friday"]),false);
});
