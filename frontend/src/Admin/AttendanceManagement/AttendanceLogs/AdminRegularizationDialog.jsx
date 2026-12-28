import { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import AttendanceService from "../services/AttendanceService";
import { payrollRegularizationLockMessage } from "../regularizationWindow";

export default function AdminRegularizationDialog({ attendance, onClose, onSubmitted }) {
  const [checkIn, setCheckIn] = useState(attendance?.checkIn?.slice(0, 8) || "");
  const [reason, setReason] = useState("");
  const [exceptionReason, setExceptionReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [checkOut, setCheckOut] = useState(attendance?.checkOut?.slice(0, 8) || "");

  const submit = async () => {
    if (saving) return;
    if (attendance?.isPayrollLocked) { setError(payrollRegularizationLockMessage); return; }
    if (!checkIn || !checkOut || reason.trim().length < 3 || exceptionReason.trim().length < 3) {
      setError("Enter the corrected check-in, corrected check-out and both reasons.");
      return;
    }
    if ((checkIn.length === 5 ? checkIn + ":00" : checkIn) ===
        (checkOut.length === 5 ? checkOut + ":00" : checkOut)) {
      setError("Check-in and check-out times must be different.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const request = await AttendanceService.createAdminRegularization({
        attendanceId: attendance.attendanceId,
        employeeId: attendance.employeeId,
        requestedCheckIn: checkIn.length === 5 ? checkIn + ":00" : checkIn,
        requestedCheckOut: checkOut.length === 5 ? checkOut + ":00" : checkOut,
        reason: reason.trim(),
        exceptionReason: exceptionReason.trim(),
      });
      onSubmitted(request);
    } catch (failure) {
      const data = failure?.response?.data;
      setError(data?.message || (failure?.response?.status === 403
        ? "Only an active administrator can authorize an exception."
        : "The request was not confirmed. Check existing requests before retrying."));
    } finally {
      setSaving(false);
    }
  };

  return <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm"
    className="attendance-regularization-dialog spark-dialog-sized spark-dialog--form">
    <DialogTitle>Admin regularization exception</DialogTitle>
    <DialogContent dividers>
      <Stack spacing={2} sx={{ pt: 1 }}>
        <Typography>{attendance.employeeName} · {attendance.azureEmployeeId} · {attendance.attendanceDate?.slice(0, 10)}</Typography>
        <Alert severity="info">This submits a pending request through the employee's approval hierarchy. The corrected check-in and check-out are sent for review. Attendance changes only after approval.</Alert>
        {attendance?.isPayrollLocked && <Alert severity="warning">{payrollRegularizationLockMessage}</Alert>}
        <TextField label="Correct check-in" type="time" value={checkIn} onChange={e => setCheckIn(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 1 } }} helperText={`Recorded: ${attendance?.checkIn?.slice(0, 8) || "Not recorded"}`} required fullWidth disabled={saving} />
        <TextField label="Correct check-out" type="time" value={checkOut} onChange={e => setCheckOut(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 1 } }} helperText={`Recorded: ${attendance?.checkOut?.slice(0, 8) || "Not recorded"}. For overnight shifts, check-out is on the following day.`} required fullWidth disabled={saving} />
        <TextField label="Correction reason" value={reason} onChange={e => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} multiline minRows={2} required fullWidth disabled={saving} />
        <TextField label="Admin exception reason" value={exceptionReason} onChange={e => setExceptionReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} multiline minRows={2} required fullWidth disabled={saving} helperText="Your administrator identity, timestamp and this reason are recorded with the request." />
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={saving}>Cancel</Button>
      <Button variant="contained" onClick={submit} disabled={saving || !checkIn || !checkOut || attendance.isRegularized === true || attendance.isPayrollLocked === true}>{saving ? "Submitting…" : "Send for approval"}</Button>
    </DialogActions>
  </Dialog>;
}
