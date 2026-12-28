import { attendanceDateKey } from "./attendanceDate.js";
import { assignedShiftForDate } from "../../utils/shiftAssignments.js";

const DAY = 86400000;
const timeParts = value => {
    const match = String(value ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/);
    if (!match) return null;
    const [, h, m, s = "0"] = match;
    return Number(h) < 24 && Number(m) < 60 && Number(s) < 60
        ? [h.padStart(2, "0"), m, s.padStart(2, "0")] : null;
};
const wallTime = (date, parts) => Date.parse(date + "T" + parts.join(":") + "+05:30");

// Display-only elapsed time. Never use this for attendance credit, payroll or exports.
// Door-backed summaries exclude actual outside intervals. Legacy elapsed display includes breaks.
export function liveElapsedTime(record, shifts = [], now = new Date()) {
    const key = attendanceDateKey(record?.attendanceDate ?? record?.AttendanceDate ?? record?.date);
    const current = new Date(now).getTime();
    if (!key || !Number.isFinite(current)) return "";
    const midnight = wallTime(key, ["00", "00", "00"]);
    if (!Number.isFinite(midnight) || new Date(midnight + 19800000).toISOString().slice(0, 10) !== key) return "";
    const status = String(record?.status ?? record?.Status ?? record?.attendanceStatus ?? "").trim().toLowerCase().replace(/[ _-]/g, "");
    if (!["present", "early", "late", "halfday", "missingcheckout", "notmarked", ""].includes(status)) return "";
    if (record?.isRegularized === true || record?.IsRegularized === true) return "";
    const office = record?.officePresence ?? record?.OfficePresence;
    const out = record?.checkOut ?? record?.CheckOut ?? record?.checkOutTime ?? record?.outTime;
    if (!office && out != null && !["", "-", "—"].includes(String(out).trim())) return "";
    const punch = record?.checkIn ?? record?.CheckIn ?? record?.checkInTime ?? record?.inTime;
    const parts = timeParts(punch);
    if (!parts) return "";
    const today = attendanceDateKey(new Date(current));
    const shift = assignedShiftForDate(key, shifts);
    const shiftStart = timeParts(shift?.startTime ?? shift?.StartTime);
    const shiftEnd = timeParts(shift?.endTime ?? shift?.EndTime);
    const overnight = shiftStart && shiftEnd && shiftEnd.join(":") <= shiftStart.join(":");
    let start = wallTime(key, parts);
    if (overnight && parts.join(":") <= shiftEnd.join(":")) start += DAY;
    if (key !== today) {
        // A previous-day night shift can stay live across midnight, until its assigned end.
        const end = overnight ? wallTime(key, shiftEnd) + DAY : NaN;
        if (!Number.isFinite(end) || current >= end || current - midnight > 2 * DAY) return "";
    }
    if (start > current || current - start >= DAY) return "";
    let seconds = Math.floor((current - start) / 1000);
    if (office) {
        const observed = indiaTimestamp(office.observedAt);
        const worked = Number(office.workedSeconds);
        if (!Number.isFinite(observed) || !Number.isFinite(worked) || worked < 0 || observed < start || observed > current + 60000) return "";
        seconds = Math.floor(worked + (office.isInOffice === true ? Math.max(0, (current - observed) / 1000) : 0));
    }
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map(value => String(value).padStart(2, "0")).join(":");
}

// Shared selection keeps My Attendance and My Dashboard on the same active shift.
export function currentAttendanceRecord(records, shifts = [], now = new Date()) {
    const today = attendanceDateKey(now);
    if (!today) return null;
    const recordDate = item => attendanceDateKey(item?.attendanceDate ?? item?.AttendanceDate ?? item?.date);
    const recent = (Array.isArray(records) ? records : []).filter(item => {
        const key = recordDate(item);
        return key && key <= today && new Date(today) - new Date(key) <= 86400000;
    }).sort((a, b) => recordDate(b).localeCompare(recordDate(a)));
    return recent.find(item => liveElapsedTime(item, shifts, now)) ||
        recent.find(item => recordDate(item) === today) || null;
}

const indiaTimestamp = value => {
    const text = String(value ?? "");
    return Date.parse(/[zZ]$|[+-]\d{2}:\d{2}$/.test(text) ? text : text + "+05:30");
};
export function workingTimeCaption(record) {
    const office = record?.officePresence ?? record?.OfficePresence;
    return office ? (office.isInOffice ? "Live working time" : "Paused · outside office") : "Live elapsed";
}
export function officeMovementTime(value) {
    const parsed = indiaTimestamp(value);
    return Number.isFinite(parsed) ? new Date(parsed).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour12: false }) : "—";
}
