import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, ListItemText, MenuItem, Paper,
    Stack, TextField, Typography,
} from "@mui/material";
import { ArrowBackRounded, AutorenewRounded, CheckRounded, CloseRounded } from "@mui/icons-material";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import dayjs from "dayjs";
import { getProfile } from "../Services/ProfileService";
import ShiftService from "./services/ShiftService";
import WeekOffSwapService from "./services/WeekOffSwapService";

const value = (item, ...keys) => keys.map((key) => item?.[key]).find((entry) => entry != null);
const employeeIdOf = (row) => Number(value(row, "employeeId", "EmployeeId", "employeeID", "EmployeeID"));
const startOf = (row) => dayjs(value(row, "fromDate", "FromDate"));
const endOf = (row) => dayjs(value(row, "toDate", "ToDate"));
const activeFor = (row, date) => String(value(row, "status", "Status") || "").toLowerCase() === "active"
    && date && !date.isBefore(startOf(row), "day") && !date.isAfter(endOf(row), "day");
const daysOff = (row) => [value(row, "weeklyOff1", "WeeklyOff1"), value(row, "weeklyOff2", "WeeklyOff2")]
    .map((day) => String(day || "").trim().toLowerCase());
const dateOnly = (date) => date?.format("YYYY-MM-DD") || "";
const displayDate = (date) => date ? dayjs(date).format("DD MMM YYYY") : "—";
const displayName = (row) => value(row, "employeeName", "EmployeeName", "name", "Name") || `Employee ${employeeIdOf(row)}`;
const departmentOf = (row) => String(value(row, "department", "Department", "departmentName", "DepartmentName") || "").trim();
const statusColor = (status) => status === "Accepted" ? "success" : ["Declined", "Rejected"].includes(status) ? "error" : "warning";
const statusLabel = (status) => status === "PendingTeamLeadApproval" ? "Awaiting team leads" : status;

export default function WeekOffSwaps() {
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [shifts, setShifts] = useState([]);
    const [requests, setRequests] = useState([]);
    const [targetId, setTargetId] = useState("");
    const [requesterDate, setRequesterDate] = useState(null);
    const [targetDate, setTargetDate] = useState(null);
    const [reason, setReason] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const person = await getProfile();
            const personId = Number(value(person, "employeeId", "employeeID", "id", "Id"));
            const [assignments, rows] = await Promise.all([
                ShiftService.getAll(), WeekOffSwapService.list(personId),
            ]);
            setProfile(person);
            setShifts(Array.isArray(assignments) ? assignments : []);
            setRequests(Array.isArray(rows) ? rows : []);
        } catch (loadError) {
            setError(loadError.message || "Could not load weekly-off swap requests.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const myId = Number(value(profile, "employeeId", "employeeID", "id", "Id"));
    const myCurrentShift = useMemo(() => shifts
        .filter((row) => employeeIdOf(row) === myId && activeFor(row, dayjs()))
        .sort((a, b) => startOf(b).valueOf() - startOf(a).valueOf())[0], [myId, shifts]);
    const myDepartment = departmentOf(profile) || departmentOf(myCurrentShift);
    const people = useMemo(() => {
        const latest = new Map();
        shifts.filter((row) => employeeIdOf(row) !== myId
            && String(value(row, "status", "Status") || "").toLowerCase() === "active")
            .sort((a, b) => startOf(b).valueOf() - startOf(a).valueOf())
            .forEach((row) => { if (!latest.has(employeeIdOf(row))) latest.set(employeeIdOf(row), row); });
        const departmentKey = myDepartment.toLocaleLowerCase();
        return [...latest.values()]
            .filter((row) => departmentKey && departmentOf(row).toLocaleLowerCase() === departmentKey)
            .sort((a, b) => displayName(a).localeCompare(displayName(b)));
    }, [myDepartment, myId, shifts]);
    const minDate = dayjs().add(1, "day").startOf("day");
    const shiftFor = (employeeId, date) => shifts.filter((row) => employeeIdOf(row) === Number(employeeId) && activeFor(row, date))
        .sort((a, b) => startOf(b).valueOf() - startOf(a).valueOf())[0];
    const isMyOffDate = (date) => daysOff(shiftFor(myId, dayjs(date))).includes(dayjs(date).format("dddd").toLowerCase());
    const isTargetOffDate = (date) => daysOff(shiftFor(targetId, dayjs(date))).includes(dayjs(date).format("dddd").toLowerCase());
    const incoming = requests.filter((row) => Number(value(row, "targetEmployeeId", "TargetEmployeeId")) === myId);
    const outgoing = requests.filter((row) => Number(value(row, "requesterEmployeeId", "RequesterEmployeeId")) === myId);

    const submit = async (event) => {
        event.preventDefault();
        setError(""); setMessage("");
        if (!targetId || !requesterDate || !targetDate || !reason.trim()) {
            setError("Choose a colleague, both weekly-off dates, and add a reason."); return;
        }
        if (dateOnly(requesterDate) === dateOnly(targetDate)) {
            setError("Choose two different dates so each employee can cover the other day."); return;
        }
        if (!isMyOffDate(requesterDate) || !isTargetOffDate(targetDate)) {
            setError("Each selected date must match that employee’s scheduled weekly off."); return;
        }
        setSubmitting(true);
        try {
            await WeekOffSwapService.create({
                targetEmployeeId: Number(targetId),
                requesterOffDate: dateOnly(requesterDate),
                targetOffDate: dateOnly(targetDate),
                reason: reason.trim(),
            }, myId);
            setMessage("Swap request sent. The other employee must accept before any attendance changes.");
            setTargetId(""); setRequesterDate(null); setTargetDate(null); setReason("");
            await load();
        } catch (submitError) {
            setError(submitError.message || "Could not send the weekly-off swap request.");
        } finally { setSubmitting(false); }
    };

    const respond = async (row, accept) => {
        const id = value(row, "weekOffSwapRequestId", "WeekOffSwapRequestId", "id", "Id");
        setBusyId(id); setError(""); setMessage("");
        try {
            await WeekOffSwapService.respond(id, accept, myId);
            setMessage(accept
                ? "You accepted the swap. Both team leads must approve before attendance changes."
                : "Swap declined.");
            await load();
        } catch (actionError) {
            setError(actionError.message || "Could not update this request.");
        } finally { setBusyId(null); }
    };

    const RequestCard = ({ row, canRespond = false }) => {
        const id = value(row, "weekOffSwapRequestId", "WeekOffSwapRequestId", "id", "Id");
        const status = value(row, "status", "Status") || "Pending";
        const waitingForLeads = status === "PendingTeamLeadApproval";
        return <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} justifyContent="space-between" alignItems={{ md: "center" }}>
                <Box>
                    <Typography fontWeight={700}>{displayName({ employeeName: value(row, "requesterName", "RequesterName"), employeeId: value(row, "requesterEmployeeId", "RequesterEmployeeId") })} ↔ {displayName({ employeeName: value(row, "targetEmployeeName", "TargetEmployeeName"), employeeId: value(row, "targetEmployeeId", "TargetEmployeeId") })}</Typography>
                    <Typography variant="body2" color="text.secondary">{displayDate(value(row, "requesterOffDate", "RequesterOffDate"))} ↔ {displayDate(value(row, "targetOffDate", "TargetOffDate"))}</Typography>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>{value(row, "reason", "Reason")}</Typography>
                    {waitingForLeads && <>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                            Colleague accepted. Attendance stays unchanged until both team leads approve.
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Requester’s lead: {value(row, "requesterLeadApproved", "RequesterLeadApproved") ? "Approved" : "Pending"}
                            {value(row, "targetLeadApprovalRequestId", "TargetLeadApprovalRequestId")
                                ? ` · Colleague’s lead: ${value(row, "targetLeadApproved", "TargetLeadApproved") ? "Approved" : "Pending"}`
                                : " · Colleague’s lead: Waiting for first approval"}
                        </Typography>
                    </>}
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                    <Chip size="small" color={statusColor(status)} label={statusLabel(status)} />
                    {canRespond && status === "Pending" && <>
                        <Button size="small" variant="contained" startIcon={<CheckRounded />} disabled={busyId === id} onClick={() => respond(row, true)}>Accept</Button>
                        <Button size="small" color="inherit" startIcon={<CloseRounded />} disabled={busyId === id} onClick={() => respond(row, false)}>Decline</Button>
                    </>}
                </Stack>
            </Stack>
        </Paper>;
    };

    return <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: "auto" }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
                <Button aria-label="Back to attendance" onClick={() => navigate("/attendance/my-attendance")} startIcon={<ArrowBackRounded />} />
                <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="h4" fontWeight={700}>Weekly-off swaps</Typography>
                    <Typography color="text.secondary">Request a one-time exchange with a colleague. After they accept, both team leads must approve before attendance changes.</Typography>
                </Box>
                <Button variant="outlined" startIcon={<AutorenewRounded />} onClick={load}>Refresh</Button>
            </Stack>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}
            <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>New swap request</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Select one of your scheduled weekly-off days and one of the colleague’s. After the colleague accepts, both team leads must approve before either attendance record changes.</Typography>
                <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
                    <TextField select required label="Colleague" value={targetId}
                        disabled={!myDepartment || people.length === 0}
                        helperText={!myDepartment
                            ? "Your department is missing from your profile and active shift assignment. Contact HR to update it."
                            : people.length === 0
                                ? `No active colleagues found in ${myDepartment}.`
                                : `Only active colleagues in ${myDepartment} are shown.`}
                        onChange={(event) => { setTargetId(event.target.value); setTargetDate(null); }}>
                        {people.map((person) => <MenuItem key={employeeIdOf(person)} value={employeeIdOf(person)}>
                            <ListItemText
                                primary={`${employeeIdOf(person)} — ${displayName(person)}`}
                                secondary={departmentOf(person)}
                            />
                        </MenuItem>)}
                    </TextField>
                    <DatePicker label="Your weekly-off date" value={requesterDate} minDate={minDate}
                        shouldDisableDate={(date) => !isMyOffDate(date)} onChange={setRequesterDate}
                        slotProps={{ textField: { required: true, fullWidth: true, helperText: "Choose a future date that is one of your scheduled weekly offs." } }} />
                    <DatePicker label="Colleague’s weekly-off date" value={targetDate} minDate={minDate}
                        shouldDisableDate={(date) => !isTargetOffDate(date)} onChange={setTargetDate}
                        slotProps={{ textField: { required: true, fullWidth: true, helperText: "Choose a future date that is the colleague’s scheduled weekly off." } }} />
                    <TextField required multiline minRows={2} maxRows={4} label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} inputProps={{ maxLength: 500 }} />
                </Box>
                <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}><Button type="submit" variant="contained" disabled={submitting || loading}>{submitting ? <CircularProgress size={20} color="inherit" /> : "Send request"}</Button></Stack>
            </Paper>
            {loading ? <Box sx={{ display: "flex", justifyContent: "center", p: 5 }}><CircularProgress /></Box> : <Stack spacing={3}>
                <Box><Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Requests to me</Typography>{incoming.length ? <Stack spacing={1.25}>{incoming.map((row) => <RequestCard key={value(row, "weekOffSwapRequestId", "WeekOffSwapRequestId", "id", "Id")} row={row} canRespond />)}</Stack> : <Typography color="text.secondary">No one has requested a weekly-off swap with you.</Typography>}</Box>
                <Box><Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>My requests</Typography>{outgoing.length ? <Stack spacing={1.25}>{outgoing.map((row) => <RequestCard key={value(row, "weekOffSwapRequestId", "WeekOffSwapRequestId", "id", "Id")} row={row} />)}</Stack> : <Typography color="text.secondary">You have not sent any swap requests.</Typography>}</Box>
            </Stack>}
        </Box>
    </LocalizationProvider>;
}
