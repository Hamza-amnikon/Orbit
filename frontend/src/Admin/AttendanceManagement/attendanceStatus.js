export const isSiteOfficeStatus = (status) =>
  String(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ") === "work from site office";

export const siteOfficeChipSx = {
  backgroundColor: "#0F766E !important",
  color: "#FFFFFF !important",
};

// Display-only keys. Attendance credit, eligibility and payroll rules stay in attendanceSummary.
export const getAttendanceColourKey = (status) => {
  const key = String(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
  if (["off", "week off", "weekly off", "weekend"].includes(key)) return "off";
  if (["present", "present day", "on time"].includes(key)) return "present";
  return ["early", "late"].includes(key) ? key : "";
};

export const attendanceStatusClassName = (status) => {
  const key = getAttendanceColourKey(status);
  return key ? `spark-attendance-status attendance-status--${key}` : "";
};

export const attendanceStatusAccent = (status) => {
  const key = getAttendanceColourKey(status);
  return key ? `var(--spark-attendance-${key}-accent)` : undefined;
};

export const attendanceStatusSx = (status) => {
  const key = getAttendanceColourKey(status);
  if (!key) return isSiteOfficeStatus(status) ? siteOfficeChipSx : undefined;
  return {
    backgroundColor: `var(--spark-attendance-${key}-bg) !important`,
    color: `var(--spark-attendance-${key}-text) !important`,
    borderColor: `var(--spark-attendance-${key}-accent) !important`,
    "& .MuiChip-icon": { color: "inherit !important" },
  };
};
