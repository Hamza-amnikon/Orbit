import { useEffect, useState } from "react";
import axios from "axios";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from "@mui/material";

const employeeApi = `${import.meta.env.VITE_EMPLOYEE_API_BASE_URL}/api/Employee`;
const leaveApi = `${import.meta.env.VITE_LEAVE_API_BASE_URL}/api/Leave`;

export default function AdminLeaveExceptionDialog({ leaveTypes, onClose, onSubmitted }) {
  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState("");
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [exceptionReason, setExceptionReason] = useState("");
  const [document, setDocument] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    axios.get(employeeApi, { signal: controller.signal }).then(response => {
      setEmployees((Array.isArray(response.data) ? response.data : [])
        .filter(employee => String(employee.status || "").toLowerCase() === "active"));
    }).catch(failure => {
      if (!axios.isCancel(failure)) setError("Could not load employees. Close and try again.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const submit = async () => {
    if (saving) return;
    if (!employeeId || !leaveTypeId || !fromDate || !toDate || fromDate > toDate ||
        reason.trim().length < 3 || exceptionReason.trim().length < 3) {
      setError("Select the employee and leave type, and enter valid dates and both reasons.");
      return;
    }
    if (document && (document.size > 10 * 1024 * 1024 || document.size === 0)) {
      setError("The supporting document must be non-empty and no larger than 10 MB.");
      return;
    }
    const body = new FormData();
    body.append("EmployeeId", employeeId);
    body.append("LeaveTypeId", leaveTypeId);
    body.append("FromDate", fromDate);
    body.append("ToDate", toDate);
    body.append("Reason", reason.trim());
    body.append("ExceptionReason", exceptionReason.trim());
    if (document) body.append("Document", document);
    setSaving(true);
    setError("");
    try {
      const response = await axios.post(`${leaveApi}/admin-exception`, body);
      onSubmitted(response.data);
    } catch (failure) {
      const data = failure?.response?.data;
      setError(typeof data === "string" ? data : data?.message ||
        (failure?.response?.status === 403 ? "Only an active administrator can authorize this exception." :
          "Submission was not confirmed. Check existing leave requests before retrying."));
    } finally { setSaving(false); }
  };

  return <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm"
    className="leave-request-dialog spark-dialog-sized spark-dialog--form">
    <DialogTitle>Admin backdated leave request</DialogTitle>
    <DialogContent dividers>
      <Stack spacing={2} sx={{ pt: 1 }}>
        <Alert severity="info">This submits leave for review through the employee's reporting hierarchy. It does not approve leave or change attendance immediately. Your administrator identity and exception reason are recorded. Backdated corrections remain available until payroll covering the requested dates has been successfully generated for this employee.</Alert>
        <TextField select label="Employee" value={employeeId} onChange={event => setEmployeeId(event.target.value)} required disabled={loading || saving}>
          {employees.map(employee => <MenuItem key={employee.employeeId} value={String(employee.employeeId)}>
            {employee.azureEmployeeId} - {employee.employeeName || [employee.firstName, employee.lastName].filter(Boolean).join(" ")}
          </MenuItem>)}
        </TextField>
        <TextField select label="Leave type" value={leaveTypeId} onChange={event => setLeaveTypeId(event.target.value)} required disabled={saving}>
          {leaveTypes.filter(type => String(type.status || "Active").toLowerCase() === "active").map(type =>
            <MenuItem key={type.leaveTypeId} value={String(type.leaveTypeId)}>{type.leaveTypeName}</MenuItem>)}
        </TextField>
        <TextField label="From date" type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required disabled={saving} />
        <TextField label="To date" type="date" value={toDate} onChange={event => setToDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} required disabled={saving} />
        <TextField label="Leave reason" value={reason} onChange={event => setReason(event.target.value)} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 500 } }} required disabled={saving} />
        <TextField label="Admin exception reason" value={exceptionReason} onChange={event => setExceptionReason(event.target.value)} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 300 } }} required disabled={saving} />
        <TextField label="Supporting document" type="file" onChange={event => setDocument(event.target.files?.[0] || null)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { accept: ".pdf,.jpg,.jpeg,.png,.doc,.docx" } }} helperText="Attach a document only when required by the leave policy. Up to 10 MB; available to the approver." disabled={saving} />
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={onClose} disabled={saving}>Cancel</Button>
      <Button variant="contained" onClick={submit} disabled={saving || loading}>{saving ? "Submitting…" : "Submit for approval"}</Button>
    </DialogActions>
  </Dialog>;
}
