import test from "node:test";
import assert from "node:assert/strict";
import { liveElapsedTime, currentAttendanceRecord } from "./liveElapsedTime.js";

const record = { attendanceDate: "2026-12-28", checkIn: "14:09:23", checkOut: null, totalHours: "", status: "Missing Checkout", breakMinutes: 60 };
const at = time => new Date("2026-12-28T" + time + "+05:30");
const night = [{ fromDate: "2026-12-01", toDate: "2027-01-03", status: "Active", startTime: "21:30:00", endTime: "07:00:00" }];

test("current open punch has a ticking display without changing recorded hours", () => {
    const before = JSON.stringify(record);
    assert.equal(liveElapsedTime(record, [], at("17:09:23")), "03:00:00");
    assert.equal(liveElapsedTime(record, [], at("17:09:24")), "03:00:01");
    assert.equal(JSON.stringify(record), before);
});
test("elapsed time includes breaks and does not pretend to be net worked hours", () => {
    assert.equal(liveElapsedTime(record, [], at("15:09:23")), "01:00:00");
});
test("checkout stops live mode, leaving recorded net hours authoritative", () => {
    assert.equal(liveElapsedTime({ ...record, checkOut: "17:00:00", totalHours: "02:20" }, [], at("18:00:00")), "");
});
test("past missing checkouts and future punches never keep counting", () => {
    assert.equal(liveElapsedTime({ ...record, attendanceDate: "2026-12-27" }, [], at("17:00:00")), "");
    assert.equal(liveElapsedTime(record, [], at("13:00:00")), "");
    assert.equal(liveElapsedTime({ ...record, attendanceDate: "2026-12-29" }, [], at("17:00:00")), "");
});
test("missing or invalid check-in and nonworking statuses have no live timer", () => {
    for (const checkIn of [null, "", "-", "25:00", "12:99", "bad"]) assert.equal(liveElapsedTime({ ...record, checkIn }, [], at("17:00:00")), "");
    for (const status of ["Leave", "Absent", "Off", "Holiday", "Work From Site Office", "WFH"]) assert.equal(liveElapsedTime({ ...record, status }, [], at("17:00:00")), "");
    assert.equal(liveElapsedTime({ ...record, isRegularized: true }, [], at("17:00:00")), "");
});
test("Indian wall time is independent of browser timezone", () => {
    assert.equal(liveElapsedTime(record, [], new Date("2026-12-28T11:39:23Z")), "03:00:00");
    assert.equal(liveElapsedTime({ ...record, CheckIn: "14:00", checkIn: undefined }, [], at("15:00:00")), "01:00:00");
});
test("ordinary open attendance stops being live at India midnight", () => {
    assert.equal(liveElapsedTime(record, [], new Date("2026-12-29T00:00:00+05:30")), "");
});
test("assigned overnight attendance remains live after midnight until shift end", () => {
    const openNight = { ...record, checkIn: "21:30:00" };
    assert.equal(liveElapsedTime(openNight, night, new Date("2026-12-29T02:00:00+05:30")), "04:30:00");
    assert.equal(liveElapsedTime(openNight, night, new Date("2026-12-29T07:00:00+05:30")), "");
    assert.equal(liveElapsedTime(openNight, [], new Date("2026-12-29T02:00:00+05:30")), "");
});
test("after-midnight night-shift check-in belongs to the following calendar date", () => {
    assert.equal(liveElapsedTime({ ...record, checkIn: "00:30:00" }, night, new Date("2026-12-29T02:00:00+05:30")), "01:30:00");
});

test("both pages select today's current attendance without mutating the records", () => {
    const past = { ...record, attendanceDate: "2026-12-27" };
    const records = [past, record];
    assert.equal(currentAttendanceRecord(records, [], at("17:00:00")), record);
    assert.deepEqual(records, [past, record]);
    assert.equal(currentAttendanceRecord([past], [], at("17:00:00")), null);
});
test("both pages select the ongoing overnight shift over a placeholder weekly-off row", () => {
    const openNight = { ...record, checkIn: "21:30:00" };
    const off = { attendanceDate: "2026-12-29", status: "Off" };
    assert.equal(currentAttendanceRecord([off, openNight], night, new Date("2026-12-29T02:00:00+05:30")), openNight);
    assert.equal(currentAttendanceRecord([off, openNight], night, new Date("2026-12-29T08:00:00+05:30")), off);
});

const returned = { ...record, officePresence: { observedAt: "2026-12-28T22:43:35", workedSeconds: 27000, isInOffice: true, lastExitAt: "2026-12-28T22:10:31", lastEntryAt: "2026-12-28T22:43:35" } };
test("door-backed working time resumes from net seconds, excluding outside gaps", () => {
    assert.equal(liveElapsedTime(returned, [], at("22:43:35")), "07:30:00");
    assert.equal(liveElapsedTime(returned, [], at("22:44:35")), "07:31:00");
    assert.equal(returned.totalHours, "");
});
test("latest OUT pauses the clock even when a checkout is present", () => {
    const outside = { ...returned, checkOut: "22:10:31", officePresence: { ...returned.officePresence, isInOffice: false } };
    assert.equal(liveElapsedTime(outside, [], at("22:44:35")), "07:30:00");
    assert.equal(liveElapsedTime(outside, [], at("22:59:35")), "07:30:00");
});
test("invalid net snapshots cannot fall back to gross elapsed time", () => {
    assert.equal(liveElapsedTime({ ...returned, officePresence: { ...returned.officePresence, workedSeconds: -1 } }, [], at("22:44:35")), "");
    assert.equal(liveElapsedTime({ ...returned, officePresence: { ...returned.officePresence, observedAt: "bad" } }, [], at("22:44:35")), "");
});
