export const isAttendanceRegularization = request =>
    String(request?.requestType || "").trim().toLowerCase() === "attendance regularization";

export function isVisibleApproval(request, employeeId, attendanceOnly, canManageAllAttendance) {
    if (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0) return false;
    if (attendanceOnly && !isAttendanceRegularization(request)) return false;
    return (attendanceOnly && canManageAllAttendance === true) ||
        Number(request.currentApproverId) === Number(employeeId) ||
        Number(request.previousApproverId) === Number(employeeId);
}

export function canDecideAttendance(request, employeeId, hasApprovalPermission) {
    return hasApprovalPermission === true && request?.canAct === true &&
        isAttendanceRegularization(request) && Number(employeeId) > 0 &&
        Number(request.employeeId) !== Number(employeeId) &&
        String(request.status || "").toLowerCase() === "pending";
}
