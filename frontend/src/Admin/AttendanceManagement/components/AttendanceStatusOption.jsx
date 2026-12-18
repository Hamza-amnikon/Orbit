import { attendanceStatusAccent } from "../attendanceStatus";

// The same dots are used in filters and the add/edit status selectors.
export default function AttendanceStatusOption({ status }) {
  const accent = attendanceStatusAccent(status);
  return (
    <span className="attendance-status-option">
      {accent && <span className="attendance-status-option-dot" aria-hidden="true" style={{ backgroundColor: accent }} />}
      {status}
    </span>
  );
}
