import { attendanceDateKey } from "./attendanceDate.js";

export const regularizationWindowNotice =
  "Attendance regularization is available only for the past seven calendar days. After this period, regularization is blocked. Corrections close when payroll covering the attendance date has been successfully generated.";

export const payrollRegularizationLockMessage = "Attendance regularization is closed because payroll covering this date has been successfully generated for this employee.";

export function regularizationWindowError(value, now = new Date(), payrollGenerated = false) {
  const key = attendanceDateKey(value);
  const today = attendanceDateKey(now);
  if (!key || !today) return "The attendance date is invalid. Refresh and try again.";
  const date = new Date(key + "T00:00:00Z");
  const current = new Date(today + "T00:00:00Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== key)
    return "The attendance date is invalid. Refresh and try again.";
  const age = (current - date) / 86400000;
  if (age < 1) return "Regularization is available only for past attendance dates, not today or future dates.";
  if (age > 7) return "The seven-day regularization period has expired for this attendance date.";
  return payrollGenerated ? payrollRegularizationLockMessage : "";
}
