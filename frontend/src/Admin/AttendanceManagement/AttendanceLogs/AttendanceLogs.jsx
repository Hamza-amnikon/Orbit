import AttendanceStatusOption from "../components/AttendanceStatusOption";
import { attendanceStatusAccent } from "../attendanceStatus";
import { MuiButtonMigration } from "../../../components/ui/MuiCompat.jsx";
import "./AttendanceLogs.css";

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Grid,
  TextField,
  MenuItem,
  Button,
  InputAdornment,
  IconButton,
  Snackbar,
  Alert,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BusinessIcon from "@mui/icons-material/Business";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import RefreshIcon from "@mui/icons-material/Refresh";
import AttendanceTable from "../components/AttendanceTable";
import DashboardCard from "../Dashboard/DashboardCard";

import AttendanceDetailsDialog from "./AttendanceDetailsDialog";
import EditAttendanceDialog from "./EditAttendanceDialog";
import DeleteAttendanceDialog from "./DeleteAttendanceDialog";
import AddAttendanceDialog from "./AddAttendanceDialog";
import AdminRegularizationDialog from "./AdminRegularizationDialog";

import AttendanceService from "../services/AttendanceService";

import GroupsIcon from "@mui/icons-material/Groups";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import TimerIcon from "@mui/icons-material/Timer";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import BeachAccessIcon from "@mui/icons-material/BeachAccess";
import HomeWorkIcon from "@mui/icons-material/HomeWork";

import AutorenewIcon from "@mui/icons-material/Autorenew";

import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";

import { useAuth } from "../../../context/AuthContext";
import { Box as MuiLayoutBox, Typography as MuiText } from "@mui/material";
import { exportRowsToExcel } from "../../../utils/exportExcel";
import { getAttendanceStatusForDuration } from "./attendanceRules";

export default function AttendanceLogs() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const permissionRoute = "/attendance/logs";

  const canView = hasPermission(permissionRoute, "view");
  const canCreate = hasPermission(permissionRoute, "create");
  const canEdit = hasPermission(permissionRoute, "edit");
  const canDelete = hasPermission(permissionRoute, "delete");
  const canExport = hasPermission(permissionRoute, "export");

  const [search, setSearch] = useState("");

  const [shift, setShift] = useState("");

  const [status, setStatus] = useState("");

  const [date, setDate] = useState(() => dayjs().format("YYYY-MM"));
  const [dayDate, setDayDate] = useState("");

  const [attendanceList, setAttendanceList] = useState([]);

  const [loading, setLoading] = useState(false);

  const [selectedAttendance, setSelectedAttendance] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [exceptionAttendance, setExceptionAttendance] = useState(null);

  const [detailsOpen, setDetailsOpen] = useState(false);

  const [editOpen, setEditOpen] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState({ open: false, message: "", severity: "success" });

  useEffect(() => {
    if (!canView) return;

    loadAttendance();
  }, [canView, date, dayDate]);

  const loadAttendance = async () => {
    try {
      setLoading(true);

      const monthStart = dayjs(`${date}-01`).startOf("month");
      const startDate = monthStart.format("YYYY-MM-DD");
      const endDateExclusive = monthStart.add(1, "month").format("YYYY-MM-DD");
      let data;

      if (dayDate) {
        data = await AttendanceService.getByDate(dayDate);
      } else {
        data = await AttendanceService.getByDateRange(startDate, endDateExclusive);
      }

      setAttendanceList(data.map((item) => ({
        ...item,
        status: getAttendanceStatusForDuration(
          item.status,
          item.checkIn,
          item.checkOut,
          item.totalHours
        ),
      })));
    } catch (error) {
      console.error("Attendance Load Error", error);
      setAttendanceList([]);
      const apiMessage = typeof error?.response?.data === "string"
        ? error.response.data
        : error?.response?.data?.message ?? error?.response?.data?.title;
      setNotice({
        open: true,
        severity: "error",
        message: error?.response?.status
          ? `Attendance API returned ${error.response.status}${apiMessage ? `: ${apiMessage}` : ". Check the API connection and try again."}`
          : "Attendance could not be loaded. Check the attendance API connection and try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => {
    loadAttendance();
  };

  const handleGenerateAttendance = async () => {
    if (!canCreate) return;

    try {
      const result = await AttendanceService.generateAttendance();

      setNotice({ open: true, severity: "success", message: `Attendance generated. ${result.generated} created, ${result.skipped} skipped, ${result.weeklyOff} weekly off.` });

      refreshData();
    } catch (error) {
      console.error(error);

      setNotice({ open: true, severity: "error", message: "Could not generate attendance. Please try again." });
    }
  };

  const resetFilters = () => {
    setSearch("");
    setShift("");
    setStatus("");
    setDate(dayjs().format("YYYY-MM"));
    setDayDate("");
  };

  const filteredByOtherFilters = attendanceList.filter((item) => {
    const keyword = search.toLowerCase().trim();

    const searchMatch =
      keyword === "" ||
      item.employeeName?.toLowerCase().includes(keyword) ||
      item.AzureEmployeeId?.toLowerCase().includes(keyword) ||
      item.department?.toLowerCase().includes(keyword) ||
      item.designation?.toLowerCase().includes(keyword);

    const shiftMatch = shift === "" || item.shift === shift;

    const attendanceDate = item.attendanceDate?.split("T")[0];
    const dateMatch = dayDate
      ? attendanceDate === dayDate
      : attendanceDate?.startsWith(date);

    return searchMatch && shiftMatch && dateMatch;
  });

  const filteredAttendance = filteredByOtherFilters.filter((item) => {
    if (!status) return true;
    if (status === "Leave") return item.status === "Leave" || item.status === "On Leave";
    if (status === "Present") return item.status === "Present" || item.status === "Early" || item.status === "Work From Site Office";
    return item.status === status;
  });

  const filteredDashboard = {
    present: filteredByOtherFilters.filter(
      x => x.status === "Present" || x.status === "Early" || x.status === "Work From Site Office"
    ).length,

    early: filteredByOtherFilters.filter(
      x => x.status === "Early"
    ).length,

    halfDay: filteredByOtherFilters.filter(
      x => x.status === "Half Day"
    ).length,

    absent: filteredByOtherFilters.filter(
      x => x.status === "Absent"
    ).length,

    late: filteredByOtherFilters.filter(
      x => x.status === "Late"
    ).length,

    leave: filteredByOtherFilters.filter(
      x =>
        x.status === "Leave" ||
        x.status === "On Leave"
    ).length,

    wfh: filteredByOtherFilters.filter(
      x => x.status === "WFH"
    ).length,
  };

  const handleDelete = async () => {
    if (!canDelete) return;

    try {
      await AttendanceService.delete(
        selectedAttendance.attendanceId
      );

      setDeleteOpen(false);

      setSelectedAttendance(null);

      refreshData();
    } catch (error) {
      console.error("Delete Error", error);
      setNotice({ open: true, severity: "error", message: "Could not delete the attendance record. Please try again." });
    }
  };

  const handleExport = async () => {
    try {
      await exportRowsToExcel(filteredAttendance, [
        ["Employee ID", (row) => row.azureEmployeeId || row.AzureEmployeeId || ""],
        ["Employee", "employeeName"], ["Department", "department"], ["Designation", "designation"],
        ["Date", (row) => row.attendanceDate ? new Date(row.attendanceDate).toLocaleDateString("en-GB") : ""],
        ["Shift", "shift"], ["Check In", "checkIn"], ["Check Out", "checkOut"], ["Total Hours", "totalHours"], ["Status", "status"],
      ], "Attendance-Logs.xlsx", "Attendance Logs");
      setNotice({ open: true, severity: "success", message: `Exported ${filteredAttendance.length} attendance records.` });
    } catch (error) {
      console.error("Attendance export error", error);
      setNotice({ open: true, severity: "error", message: "Could not export attendance records." });
    }
  };

  const shifts = [
    ...new Set(attendanceList.map((x) => x.shift)),
  ].filter(Boolean);

  const statuses = [
    ...new Set(attendanceList.map((x) => x.status)),
  ];

  if (!canView) {
    return null;
  }

  return (
    <MuiLayoutBox className="attendance-logs" component="div">
      {/* HEADER */}

      <MuiLayoutBox className="attendance-header-card" component="div">
        <MuiLayoutBox className="attendance-header-leading" component="div">
          <IconButton aria-label="Back to Attendance" onClick={() => navigate("/attendance")} className="attendance-back-button"><ArrowBackRoundedIcon /></IconButton>
          <MuiLayoutBox component="div">
          <MuiText component="h2" variant="h5">Attendance Logs</MuiText>

          <MuiText component="p" variant="body1">
            View, search and manage employee attendance records.
          </MuiText>
          </MuiLayoutBox>
        </MuiLayoutBox>

        <MuiLayoutBox className="attendance-header-actions" component="div">

          <MuiButtonMigration
            className="outline-btn"
            onClick={refreshData}
          >
            <RefreshIcon />
            Refresh
          </MuiButtonMigration>

          {canCreate && (
            <MuiButtonMigration
              className="outline-btn"
              onClick={handleGenerateAttendance}
            >
              <AutorenewIcon />
              Generate Attendance
            </MuiButtonMigration>
          )}

          {canExport && (
            <MuiButtonMigration className="outline-btn" onClick={handleExport}>
              <FileDownloadIcon />
              Export Excel
            </MuiButtonMigration>
          )}

          {canCreate && (
            <MuiButtonMigration
              className="primary-btn"
              onClick={() => setAddOpen(true)}
            >
              <AddIcon />
              Add Attendance
            </MuiButtonMigration>
          )}

        </MuiLayoutBox>
      </MuiLayoutBox>

      {/* DASHBOARD */}

      <MuiLayoutBox className="attendance-summary-grid" component="div">

        <DashboardCard
          title="Present"
          value={filteredDashboard.present}
          subtitle="Includes early arrivals and site office days"
          color={attendanceStatusAccent("Present")}
          icon={<GroupsIcon />}
          onClick={() => setStatus((current) => current === "Present" ? "" : "Present")}
          selected={status === "Present"}
        />

        <DashboardCard
          title="Early"
          value={filteredDashboard.early}
          subtitle="Arrived before shift start"
          color={attendanceStatusAccent("Early")}
          icon={<WbSunnyOutlinedIcon />}
          onClick={() => setStatus((current) => current === "Early" ? "" : "Early")}
          selected={status === "Early"}
        />

        <DashboardCard
          title="Half Day"
          value={filteredDashboard.halfDay}
          subtitle="Under 8h 15m worked"
          color="#F59E0B"
          icon={<AccessTimeIcon />}
          onClick={() => setStatus((current) => current === "Half Day" ? "" : "Half Day")}
          selected={status === "Half Day"}
        />

        <DashboardCard
          title="Absent"
          value={filteredDashboard.absent}
          subtitle="Employees Absent"
          color="#EF4444"
          icon={<PersonOffIcon />}
          onClick={() => setStatus((current) => current === "Absent" ? "" : "Absent")}
          selected={status === "Absent"}
        />

        <DashboardCard
          title="Late"
          value={filteredDashboard.late}
          subtitle="Late Check-ins"
          color={attendanceStatusAccent("Late")}
          icon={<TimerIcon />}
          onClick={() => setStatus((current) => current === "Late" ? "" : "Late")}
          selected={status === "Late"}
        />

        <DashboardCard
          title="On Leave"
          value={filteredDashboard.leave}
          subtitle="Approved Leave"
          color="#8B5CF6"
          icon={<BeachAccessIcon />}
          onClick={() => setStatus((current) => current === "Leave" || current === "On Leave" ? "" : "Leave")}
          selected={status === "Leave" || status === "On Leave"}
        />

        <DashboardCard
          title="WFH"
          value={filteredDashboard.wfh}
          subtitle="Work From Home"
          color="#06B6D4"
          icon={<HomeWorkIcon />}
          onClick={() => setStatus((current) => current === "WFH" ? "" : "WFH")}
          selected={status === "WFH"}
        />

      </MuiLayoutBox>

      {/* FILTERS */}

      <MuiLayoutBox className="attendance-filter-card" component="div">
        <Grid container spacing={2} alignItems="center">

          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              className="attendance-search-field"
              fullWidth
              placeholder="Search by name, employee ID or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{ input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
                endAdornment: search ? <InputAdornment position="end"><IconButton aria-label="Clear search" size="small" onClick={() => setSearch("")}><CloseRoundedIcon fontSize="small" /></IconButton></InputAdornment> : null,
              } }}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <TextField
              select
              fullWidth
              value={shift}
              label="Shift"
              onChange={(e) => setShift(e.target.value)}
              slotProps={{ input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <AccessTimeIcon />
                  </InputAdornment>
                ),
              } }}
            >
              <MenuItem value="">All Shifts</MenuItem>

              <MenuItem value="Morning">
                Morning Shift
              </MenuItem>

              <MenuItem value="Evening">
                Evening Shift
              </MenuItem>

              <MenuItem value="Night">
                Night Shift
              </MenuItem>
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <TextField
              select
              fullWidth
              value={status}
              label="Status"
              onChange={(e) => setStatus(e.target.value)}
              slotProps={{ input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <TaskAltIcon />
                  </InputAdornment>
                ),
              } }}
            >
              <MenuItem value="">All Status</MenuItem>

              {statuses.map((item) => (
                <MenuItem key={item} value={item}>
                  <AttendanceStatusOption status={item} />
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DatePicker
                label="Month"
                views={["year", "month"]}
                value={dayjs(`${date}-01`)}
                onChange={(value) => {
                  setDate(value?.isValid() ? value.format("YYYY-MM") : dayjs().format("YYYY-MM"));
                  setDayDate("");
                }}
                format="MMMM YYYY"
                slotProps={{ textField: { fullWidth: true, size: "medium" }, popper: { className: "attendance-date-popover" } }}
              />
            </LocalizationProvider>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DatePicker
                label="Date"
                value={dayDate ? dayjs(dayDate) : null}
                minDate={dayjs(`${date}-01`)}
                maxDate={dayjs(`${date}-01`).endOf("month")}
                onChange={(value) => setDayDate(value?.isValid() ? value.format("YYYY-MM-DD") : "")}
                format="DD-MM-YYYY"
                clearable
                slotProps={{ textField: { fullWidth: true, size: "medium" }, popper: { className: "attendance-date-popover" } }}
              />
            </LocalizationProvider>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 1 }}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<RefreshIcon />}
              onClick={resetFilters}
              sx={{
                height: 48,
                minWidth: 0,
                px: 1.5,
                borderRadius: 2.5,
                textTransform: "none",
                whiteSpace: "nowrap",
              }}
            >
              Reset
            </Button>
          </Grid>

        </Grid>
      </MuiLayoutBox>

      {/* TABLE */}

      <MuiLayoutBox className="attendance-table-card" component="div">

        <MuiLayoutBox className="table-header" component="div">

          <MuiLayoutBox className="table-header-left" component="div">

            <MuiText className="table-tag" component="span" variant="inherit">
              ATTENDANCE DIRECTORY
            </MuiText>

            <MuiText component="h3" variant="h6">Attendance Log List</MuiText>

            <MuiText component="p" variant="body1">
              View and manage daily employee attendance records.
            </MuiText>

          </MuiLayoutBox>

          <MuiLayoutBox className="table-header-right" component="div">

            <MuiLayoutBox className="record-count" component="div">
              <MuiText component="strong" variant="inherit">{filteredAttendance.length}</MuiText>

              <MuiText component="span" variant="inherit">Records</MuiText>
            </MuiLayoutBox>

          </MuiLayoutBox>

        </MuiLayoutBox>

        <AttendanceTable
          key={`${search}|${shift}|${status}|${date}|${dayDate}`}
          rows={filteredAttendance}
          loading={loading}

          onView={(row) => {
            if (!canView) return;

            setSelectedAttendance(row);

            setDetailsOpen(true);
          }}

          onEdit={(row) => {
            if (!canEdit) return;

            setSelectedAttendance(row);

            setEditOpen(true);
          }}

          onAdminRegularization={canEdit ? setExceptionAttendance : undefined}

          onDelete={(row) => {
            if (!canDelete) return;

            setSelectedAttendance(row);

            setDeleteOpen(true);
          }}
        />

      </MuiLayoutBox>

      {/* DIALOGS */}
      {canEdit && exceptionAttendance && (
        <AdminRegularizationDialog key={exceptionAttendance.attendanceId}
          attendance={exceptionAttendance}
          onClose={() => setExceptionAttendance(null)}
          onSubmitted={(request) => {
            setExceptionAttendance(null);
            setNotice({ open: true, severity: "success", message: `Regularization request #${request.attendanceRegularizationRequestId} submitted for approval. Attendance is unchanged until approval.` });
          }} />
      )}


      {canCreate && (
        <AddAttendanceDialog
          open={addOpen}
          onClose={() => setAddOpen(false)}
          onSaved={refreshData}
        />
      )}

      <AttendanceDetailsDialog
        open={detailsOpen}
        attendance={selectedAttendance}
        onClose={() => setDetailsOpen(false)}
      />

      <Snackbar open={notice.open} autoHideDuration={4500} onClose={() => setNotice((current) => ({ ...current, open: false }))} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        <Alert severity={notice.severity} variant="filled" onClose={() => setNotice((current) => ({ ...current, open: false }))}>{notice.message}</Alert>
      </Snackbar>

      {/* EDIT */}

      {canEdit && (
        <EditAttendanceDialog
          open={editOpen}
          attendance={selectedAttendance}
          onClose={() => {
            setEditOpen(false);
            setSelectedAttendance(null);
          }}
          onUpdated={() => {
            setEditOpen(false);
            setSelectedAttendance(null);
            refreshData();
          }}
        />
      )}

      {canDelete && (
        <DeleteAttendanceDialog
          open={deleteOpen}
          attendance={selectedAttendance}
          onClose={() => {
            setDeleteOpen(false);

            setSelectedAttendance(null);
          }}
          onDelete={handleDelete}
        />
      )}

    </MuiLayoutBox>
  );
}
