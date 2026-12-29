import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, Button, Chip, CircularProgress, Divider, ListItemText, MenuItem,
    Paper, Stack, TextField, Typography,
} from "@mui/material";
import {
    ArrowBackRounded, AutorenewRounded, CheckCircleOutlineRounded, CheckRounded, CloseRounded,
    EventAvailableRounded, GroupsRounded,
    InfoOutlined, SendRounded, SwapHorizRounded,
} from "@mui/icons-material";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import dayjs from "dayjs";
import "dayjs/locale/en-gb";
import { getProfile } from "../Services/ProfileService";
import ShiftService from "./services/ShiftService";
import WeekOffSwapService from "./services/WeekOffSwapService";
import "./WeekOffSwaps.css";

const value = (item, ...keys) => keys.map((key) => item?.[key]).find((entry) => entry != null);
const employeeIdOf = (row) => Number(value(row, "employeeId", "EmployeeId", "employeeID", "EmployeeID"));
const azureEmployeeIdOf = (row) => value(row, "azureEmployeeId", "AzureEmployeeId", "azureEmployeeID", "AzureEmployeeID");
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
const statusLabel = (status) => ({
    Pending: "Waiting for colleague",
    PendingTeamLeadApproval: "Awaiting approvals",
    Accepted: "Approved",
    Declined: "Declined",
    Rejected: "Declined",
}[status] || status);

const workflowSteps = [
    { title: "Send the request", detail: "Choose your weekly off and your colleague’s weekly off.", icon: <SendRounded /> },
    { title: "Colleague accepts", detail: "The colleague confirms they agree to the exchange.", icon: <GroupsRounded /> },
    { title: "Team leads approve", detail: "Team leads must approve before attendance changes.", icon: <CheckCircleOutlineRounded /> },
    { title: "Attendance updates", detail: "The selected dates are exchanged after all approvals.", icon: <EventAvailableRounded /> },
];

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
            setError("Choose a colleague, each weekly-off date, and add a reason."); return;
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
            setMessage("Swap request sent. The colleague must accept, then both reporting-lead approval stages must be completed before attendance changes.");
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
                ? "You accepted the swap. Team leads must approve before attendance changes."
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
        const requesterName = displayName({ employeeName: value(row, "requesterName", "RequesterName"), employeeId: value(row, "requesterEmployeeId", "RequesterEmployeeId") });
        const targetName = displayName({ employeeName: value(row, "targetEmployeeName", "TargetEmployeeName"), employeeId: value(row, "targetEmployeeId", "TargetEmployeeId") });
        const peoplePair = [
            { label: canRespond ? "Request from" : "You", name: canRespond ? requesterName : requesterName },
            { label: canRespond ? "You" : "Swap partner", name: targetName },
        ];
        const requesterLeadDone = Boolean(value(row, "requesterLeadApproved", "RequesterLeadApproved"));
        const targetLeadId = value(row, "targetLeadApprovalRequestId", "TargetLeadApprovalRequestId");
        const targetLeadDone = Boolean(value(row, "targetLeadApproved", "TargetLeadApproved"));

        return <Paper className="weekoff-swap-request-card" variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Stack spacing={1.5}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between" alignItems={{ sm: "center" }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Box className="weekoff-swap-mini-icon" sx={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 2, color: "primary.main", bgcolor: "action.hover" }}><SwapHorizRounded fontSize="small" /></Box>
                        <Typography fontWeight={700}>Swap request</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Chip size="small" color={statusColor(status)} label={statusLabel(status)} />
                        {canRespond && status === "Pending" && <>
                            <Button size="small" variant="contained" startIcon={<CheckRounded />} disabled={busyId === id} onClick={() => respond(row, true)}>Accept</Button>
                            <Button size="small" color="inherit" startIcon={<CloseRounded />} disabled={busyId === id} onClick={() => respond(row, false)}>Decline</Button>
                        </>}
                    </Stack>
                </Stack>

                <Box className="weekoff-swap-participants" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) 28px minmax(0, 1fr)" }, alignItems: "center", gap: 1.25 }}>
                    <Box className="weekoff-swap-person" sx={{ p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.default", minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary">{peoplePair[0].label}</Typography>
                        <Typography fontWeight={700}>{peoplePair[0].name}</Typography>
                        <Typography variant="body2" color="text.secondary">Off on {displayDate(value(row, "requesterOffDate", "RequesterOffDate"))}</Typography>
                    </Box>
                    <SwapHorizRounded className="weekoff-swap-arrow" aria-hidden="true" sx={{ color: "primary.main", justifySelf: "center" }} />
                    <Box className="weekoff-swap-person" sx={{ p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.default", minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary">{peoplePair[1].label}</Typography>
                        <Typography fontWeight={700}>{peoplePair[1].name}</Typography>
                        <Typography variant="body2" color="text.secondary">Off on {displayDate(value(row, "targetOffDate", "TargetOffDate"))}</Typography>
                    </Box>
                </Box>

                {value(row, "reason", "Reason") && <Typography variant="body2" className="weekoff-swap-reason">
                    <Box component="span" fontWeight={700}>Reason: </Box>{value(row, "reason", "Reason")}
                </Typography>}

                {waitingForLeads && <Box className="weekoff-swap-approvals" sx={{ p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.default" }}>
                    <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>Team lead approvals</Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                        <Chip size="small" icon={requesterLeadDone ? <CheckRounded /> : undefined}
                            color={requesterLeadDone ? "success" : "warning"}
                            variant={requesterLeadDone ? "filled" : "outlined"}
                            label={`Requester’s lead: ${requesterLeadDone ? "Approved" : "Pending"}`} />
                        <Chip size="small" icon={targetLeadDone ? <CheckRounded /> : undefined}
                            color={targetLeadDone ? "success" : "warning"}
                            variant={targetLeadDone ? "filled" : "outlined"}
                            label={`Colleague’s lead: ${targetLeadId ? (targetLeadDone ? "Approved" : "Pending") : "Waiting for first approval"}`} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                        Attendance stays unchanged until both approval stages are completed.
                    </Typography>
                </Box>}
            </Stack>
        </Paper>;
    };

    const RequestSection = ({ title, subtitle, rows, icon, emptyTitle, emptyText, canRespond = false }) => (
        <Paper className="weekoff-swap-section" variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3, minHeight: 228 }}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
                <Box className="weekoff-swap-section-icon" sx={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 2, color: "primary.main", bgcolor: "action.hover" }}>{icon}</Box>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" fontWeight={700}>{title}</Typography>
                    <Typography variant="body2" color="text.secondary">{subtitle}</Typography>
                </Box>
                <Chip size="small" label={rows.length} className="weekoff-swap-count" aria-label={`${rows.length} ${title.toLowerCase()}`} />
            </Stack>
            <Divider sx={{ mb: 2 }} />
            {rows.length ? <Stack spacing={1.5}>{rows.map((row) => <RequestCard
                key={value(row, "weekOffSwapRequestId", "WeekOffSwapRequestId", "id", "Id")}
                row={row} canRespond={canRespond} />)}</Stack> : <Box className="weekoff-swap-empty-state" sx={{ display: "grid", justifyItems: "center", alignContent: "center", textAlign: "center", gap: 0.75, minHeight: 132, px: 2 }}>
                <Box className="weekoff-swap-empty-icon" sx={{ display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: "50%", color: "primary.main", bgcolor: "action.hover", mb: 0.5 }}>{icon}</Box>
                <Typography fontWeight={700}>{emptyTitle}</Typography>
                <Typography variant="body2" color="text.secondary">{emptyText}</Typography>
            </Box>}
        </Paper>
    );

    return <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
        <Box component="main" className="weekoff-swaps-page" sx={{ px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 2, md: 3 }, maxWidth: 1480, mx: "auto" }}>
            <Stack className="weekoff-swaps-header" direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
                <Button aria-label="Back to attendance" className="weekoff-back-button" onClick={() => navigate("/attendance/my-attendance")} sx={{ minWidth: 44, width: 44, height: 44, p: 0, border: "1px solid", borderColor: "divider", borderRadius: 2, color: "text.primary", bgcolor: "background.paper" }}>
                    <ArrowBackRounded />
                </Button>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography className="weekoff-eyebrow" variant="overline">Attendance · Schedule exchange</Typography>
                    <Typography variant="h4" fontWeight={750} sx={{ lineHeight: 1.15 }}>Weekly-off swaps</Typography>
                    <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                        Exchange a scheduled day off with a colleague in your department. After they accept, both reporting-lead approval stages must be completed before attendance changes.
                    </Typography>
                </Box>
                <Button className="weekoff-refresh-button" variant="outlined" startIcon={<AutorenewRounded />} onClick={load} disabled={loading}>
                    Refresh
                </Button>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

            <Box className="weekoff-swap-layout" sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.55fr) minmax(300px, .85fr)" }, gap: { xs: 2, md: 2.5 }, alignItems: "start" }}>
                <Paper component="form" onSubmit={submit} className="weekoff-swap-form weekoff-swap-panel" variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3 }}>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2.5 }}>
                        <Box className="weekoff-swap-form-icon" sx={{ display: "grid", placeItems: "center", width: 46, height: 46, borderRadius: 2.5, color: "primary.main", bgcolor: "action.hover", flexShrink: 0 }}><SwapHorizRounded /></Box>
                        <Box>
                            <Typography variant="h6" fontWeight={700}>Create a swap request</Typography>
                            <Typography variant="body2" color="text.secondary">Pick each scheduled weekly-off date and tell your colleague why.</Typography>
                        </Box>
                    </Stack>

                    <Box sx={{ display: "grid", gap: { xs: 1.75, md: 2 }, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
                        <TextField select required label="Colleague" value={targetId}
                            disabled={!myDepartment || people.length === 0}
                            helperText={!myDepartment
                                ? "Your department is missing from your profile and active shift assignment. Contact HR to update it."
                                : people.length === 0
                                    ? `No active colleagues found in ${myDepartment}.`
                                    : `Only active colleagues in ${myDepartment} are shown.`}
                            onChange={(event) => { setTargetId(event.target.value); setTargetDate(null); }}
                            sx={{ gridColumn: { md: "1 / -1" } }}>
                            {people.map((person) => <MenuItem key={employeeIdOf(person)} value={employeeIdOf(person)}>
                                <ListItemText primary={`${azureEmployeeIdOf(person) ?? "Azure ID unavailable"} — ${displayName(person)}`} secondary={departmentOf(person)} />
                            </MenuItem>)}
                        </TextField>
                        <DatePicker label="Your weekly-off date" value={requesterDate} minDate={minDate}
                            shouldDisableDate={(date) => !isMyOffDate(date)} onChange={setRequesterDate}
                            slotProps={{ textField: { required: true, fullWidth: true, helperText: "Select a future date from your shift’s weekly offs." } }} />
                        <DatePicker label="Colleague’s weekly-off date" value={targetDate} minDate={minDate}
                            shouldDisableDate={(date) => !isTargetOffDate(date)} onChange={setTargetDate}
                            slotProps={{ textField: { required: true, fullWidth: true, helperText: "Select a future date from their shift’s weekly offs." } }} />
                        <TextField className="weekoff-swap-reason-field" required multiline minRows={2} maxRows={4} label="Reason for the swap" value={reason}
                            onChange={(event) => setReason(event.target.value)} inputProps={{ maxLength: 500 }}
                            helperText={`${reason.length}/500 characters`} sx={{ gridColumn: { md: "1 / -1" } }} />
                    </Box>
                    <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between" sx={{ mt: 2.5 }}>
                        <Typography variant="caption" color="text.secondary">Dates are checked against active shift assignments.</Typography>
                        <Button type="submit" variant="contained" size="large" startIcon={<SendRounded />} disabled={submitting || loading}>
                            {submitting ? <CircularProgress size={20} color="inherit" /> : "Send request"}
                        </Button>
                    </Stack>
                </Paper>

                <Paper className="weekoff-swap-guide weekoff-swap-panel" variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
                        <Box className="weekoff-swap-section-icon" sx={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 2, color: "primary.main", bgcolor: "action.hover" }}><InfoOutlined /></Box>
                        <Box>
                            <Typography variant="h6" fontWeight={700}>How it works</Typography>
                            <Typography variant="body2" color="text.secondary">The swap is not final until every step is complete.</Typography>
                        </Box>
                    </Stack>
                    <Stack className="weekoff-swap-steps" spacing={0}>
                        {workflowSteps.map((step, index) => <Box className="weekoff-swap-step" key={step.title} sx={{ display: "flex", alignItems: "stretch" }}>
                            <Box className="weekoff-swap-step-marker" sx={{ display: "flex", flexDirection: "column", alignItems: "center", mr: 1.5 }}>
                                <Box className="weekoff-swap-step-icon" sx={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "50%", color: "primary.main", bgcolor: "action.hover", flexShrink: 0 }}>{step.icon}</Box>
                                {index < workflowSteps.length - 1 && <Box className="weekoff-swap-step-line" sx={{ width: "2px", minHeight: 24, flexGrow: 1, bgcolor: "divider" }} />}
                            </Box>
                            <Box className="weekoff-swap-step-copy" sx={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1, pt: 0.25, pb: 2.25 }}>
                                <Typography fontWeight={700}>{step.title}</Typography>
                                <Typography variant="body2" color="text.secondary">{step.detail}</Typography>
                            </Box>
                        </Box>)}
                    </Stack>
                    <Box className="weekoff-swap-guide-note" sx={{ p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.default" }}>
                        <Typography variant="body2" fontWeight={600}>Attendance remains unchanged while the request is pending.</Typography>
                    </Box>
                </Paper>
            </Box>

            {loading ? <Paper className="weekoff-swap-loading" variant="outlined" sx={{ mt: 3, p: 5, borderRadius: 3, display: "grid", justifyItems: "center", gap: 1.5 }}>
                <CircularProgress size={28} />
                <Typography color="text.secondary">Loading your swap requests…</Typography>
            </Paper> : <Box className="weekoff-swap-requests-grid" sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 2, md: 2.5 }, mt: 3 }}>
                <RequestSection title="Requests to review" subtitle="Swaps colleagues have sent you" rows={incoming}
                    icon={<GroupsRounded />} emptyTitle="No requests to review" emptyText="New requests from colleagues will appear here." canRespond />
                <RequestSection title="Sent by me" subtitle="Track swaps you have requested" rows={outgoing}
                    icon={<SwapHorizRounded />} emptyTitle="No requests sent yet" emptyText="Your submitted swap requests will appear here." />
            </Box>}
        </Box>
    </LocalizationProvider>;
}
