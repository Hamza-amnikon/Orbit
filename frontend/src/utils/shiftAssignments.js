const normalize = value => String(value ?? "").trim().toLowerCase();
const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function dateKey(value) {
    const text = value instanceof Date
        ? Number.isNaN(value.getTime()) ? "" : [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-")
        : String(value ?? "");
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T| )/);
    if (!match) return "";
    const [, y, m, d] = match;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    return date.getUTCFullYear() === Number(y) && date.getUTCMonth() + 1 === Number(m) && date.getUTCDate() === Number(d)
        ? `${y}-${m}-${d}` : "";
}
const fromKey = shift => dateKey(shift?.fromDate ?? shift?.FromDate ?? shift?.startDate ?? shift?.StartDate);
const toKey = shift => dateKey(shift?.toDate ?? shift?.ToDate ?? shift?.endDate ?? shift?.EndDate);
const isActive = shift => normalize(shift?.status ?? shift?.Status ?? "active") === "active";

export function employeeShiftAssignments(shifts, employee) {
    const id = normalize(employee?.employeeId ?? employee?.EmployeeId ?? employee?.employeeID);
    const code = normalize(employee?.azureEmployeeId ?? employee?.AzureEmployeeId ?? employee?.azureEmployeeID);
    return (Array.isArray(shifts) ? shifts : []).filter(shift => {
        if (!isActive(shift)) return false;
        const shiftCode = normalize(shift?.azureEmployeeId ?? shift?.AzureEmployeeId ?? shift?.azureEmployeeID);
        // A reused display name must never select another employee's assignment.
        if (code && shiftCode) return code === shiftCode;
        const shiftId = normalize(shift?.employeeId ?? shift?.EmployeeId ?? shift?.employeeID);
        return Boolean(id && shiftId && id === shiftId);
    });
}

export function assignedShiftForDate(date, shifts) {
    const key = dateKey(date);
    if (!key) return null;
    return (Array.isArray(shifts) ? shifts : []).filter(shift => {
        const from = fromKey(shift), to = toKey(shift);
        return isActive(shift) && from && to && from <= key && key <= to;
    }).sort((a, b) => fromKey(b).localeCompare(fromKey(a)) ||
        Number(b.shiftId ?? b.ShiftId ?? 0) - Number(a.shiftId ?? a.ShiftId ?? 0))[0] ?? null;
}

export function shiftWeeklyOffDays(shift) {
    if (!shift) return [];
    const first = shift.weeklyOff1 ?? shift.WeeklyOff1 ?? shift.weeklyoff1 ?? shift.weekly_off1 ?? shift.weeklyOffDay1 ?? shift.WeeklyOffDay1 ?? shift.weekOff1 ?? shift.WeekOff1;
    const second = shift.weeklyOff2 ?? shift.WeeklyOff2 ?? shift.weeklyoff2 ?? shift.weekly_off2 ?? shift.weeklyOffDay2 ?? shift.WeeklyOffDay2 ?? shift.weekOff2 ?? shift.WeekOff2;
    const array = shift.weeklyOffs ?? shift.WeeklyOffs ?? shift.weekly_offs;
    return [...new Set([first, second, ...(Array.isArray(array) ? array : [])].map(normalize)
        .map(day => ({ tues: "tuesday", thurs: "thursday" })[day] ?? weekdays.find(name => day === name || day === name.slice(0, 3)))
        .filter(Boolean))];
}

export function isAssignedWeeklyOff(date, shifts, additionalDays = []) {
    const shift = assignedShiftForDate(date, shifts);
    if (!shift) return false;
    const key = dateKey(date);
    const weekday = weekdays[new Date(key + "T00:00:00Z").getUTCDay()];
    return shiftWeeklyOffDays({ ...shift, weeklyOffs: [...shiftWeeklyOffDays(shift), ...additionalDays] }).includes(weekday);
}
