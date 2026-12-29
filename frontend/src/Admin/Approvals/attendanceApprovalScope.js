export const isAttendanceRegularization = request =>
    String(request?.requestType || "").trim().toLowerCase() === "attendance regularization";

export const isWeeklyOffSwap = request =>
    String(request?.requestType || "").trim().toLowerCase() === "weekly-off swap";

export function isVisibleApproval(request, employeeId, attendanceOnly, canManageAllAttendance) {
    if (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0) return false;
    if (attendanceOnly && !isAttendanceRegularization(request)) return false;
    return (!attendanceOnly && isWeeklyOffSwap(request) && request.canAdministerSwap === true) ||
        (attendanceOnly && canManageAllAttendance === true) ||
        Number(request.currentApproverId) === Number(employeeId) ||
        Number(request.previousApproverId) === Number(employeeId);
}

export function canDecideAttendance(request, employeeId, hasApprovalPermission) {
    return hasApprovalPermission === true && request?.canAct === true &&
        isAttendanceRegularization(request) && Number(employeeId) > 0 &&
        Number(request.employeeId) !== Number(employeeId) &&
        String(request.status || "").toLowerCase() === "pending";
}

export function canDecideSwap(request, employeeId, hasApprovalPermission) {
    const details = request?.weekOffSwapDetails || request?.swapDetails;
    const requester = Number(details?.requesterEmployeeId);
    const target = Number(details?.targetEmployeeId);
    return hasApprovalPermission === true && isWeeklyOffSwap(request) && request?.canAct === true &&
        Number(employeeId) > 0 && requester > 0 && target > 0 &&
        requester !== Number(employeeId) && target !== Number(employeeId) &&
        String(request.status || "").toLowerCase() === "pending";
}
