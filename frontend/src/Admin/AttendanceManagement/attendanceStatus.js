export const isSiteOfficeStatus = (status) =>
  String(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ") === "work from site office";

export const siteOfficeChipSx = {
  backgroundColor: "#0F766E !important",
  color: "#FFFFFF !important",
};

// Display-only keys. Attendance credit, eligibility and payroll rules stay in attendanceSummary.
export const isApprovedRegularizedAttendance = (record, request) =>
  record?.isRegularized === true ||
  String(request?.status ?? record?.regularizationStatus ?? "").trim().toLowerCase() === "approved";

export const getAttendanceColourKey = (status, record, request) => {
  if (isApprovedRegularizedAttendance(record, request)) return "present";
  const key = String(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
  if (key === "missing checkout") return "late"; // Incomplete attendance uses the warning palette.
  if (["off", "week off", "weekly off", "weekend"].includes(key)) return "off";
  if (["present", "present day", "on time"].includes(key)) return "present";
  return ["early", "late"].includes(key) ? key : "";
};

export const attendanceStatusClassName = (status, record, request) => {
  const key = getAttendanceColourKey(status, record, request);
  return key ? `spark-attendance-status attendance-status--${key}` : "";
};

export const attendanceStatusAccent = (status) => {
  const key = getAttendanceColourKey(status);
  return key ? `var(--spark-attendance-${key}-accent)` : undefined;
};

export const attendanceStatusSx = (status, record, request) => {
  const key = getAttendanceColourKey(status, record, request);
  if (!key) return isSiteOfficeStatus(status) ? siteOfficeChipSx : undefined;
  return {
    backgroundColor: `var(--spark-attendance-${key}-bg) !important`,
    color: `var(--spark-attendance-${key}-text) !important`,
    borderColor: `var(--spark-attendance-${key}-accent) !important`,
    "& .MuiChip-icon": { color: "inherit !important" },
  };
};
