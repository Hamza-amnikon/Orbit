import { attendanceDateKey } from "../Admin/AttendanceManagement/attendanceDate.js";

export const usesPayrollCycle = (year, month) => Number(year) * 100 + Number(month) >= 202612;
export function payrollCycle(year, month) {
    const modern = usesPayrollCycle(year, month);
    return {
        start: new Date(year, month - (modern ? 2 : 1), modern ? 26 : 1),
        end: new Date(year, month - (modern ? 1 : 0), modern ? 25 : 0),
        processingDate: new Date(year, month - 1, modern ? 26 : Math.min(30, new Date(year, month, 0).getDate())),
    };
}
export function payrollCorrectionError(value, now = new Date()) {
    const key = attendanceDateKey(value), current = attendanceDateKey(now);
    if (!key || !current) return "";
    const [year, month, day] = key.split("-").map(Number);
    const end = new Date(Date.UTC(year, month - 1 + (day >= 26 ? 1 : 0), 25));
    if (!usesPayrollCycle(end.getUTCFullYear(), end.getUTCMonth() + 1)) return "";
    return current > end.toISOString().slice(0,10)
        ? "The payroll correction deadline has passed. Attendance and leave corrections must be completed by the end of the 25th."
        : "";
}
export function payrollProcessingError(year, month, now = new Date()) {
    const key = attendanceDateKey(now);
    return usesPayrollCycle(year, month) && key < String(year) + "-" + String(month).padStart(2,"0") + "-26"
        ? "Payroll processing is available from the 26th after the attendance cycle closes." : "";
}
