import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import "./DashboardBottom.css";

import PersonIcon from "@mui/icons-material/Person";
import EventNoteIcon from "@mui/icons-material/EventNote";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import DescriptionIcon from "@mui/icons-material/Description";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { Box as MuiLayoutBox, Typography as MuiText } from "@mui/material";
import { attendanceCalendarDate, attendanceDateKey } from "../AttendanceManagement/attendanceDate";
import { getActiveHolidayEvents } from "../AttendanceManagement/holidayEvents";

const API_URL = `${import.meta.env.VITE_EVENT_API_BASE_URL}/api/Event`;

function DashboardBottom() {
    const navigate = useNavigate();

    const [holidays, setHolidays] = useState([]);
    const [loadingHolidays, setLoadingHolidays] = useState(true);

    // =========================================================
    // GET UPCOMING HOLIDAYS FROM EVENT API
    // =========================================================

    useEffect(() => {
        const loadHolidays = async () => {
            try {
                setLoadingHolidays(true);

                const response = await fetch(API_URL);

                if (!response.ok) {
                    throw new Error(
                        `Event API returned ${response.status}`
                    );
                }

                const result = await response.json();

                const today = attendanceDateKey(new Date());
                const upcomingEvents = getActiveHolidayEvents(result)
                    .filter((event) => event.date >= today)
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .slice(0, 3);

                setHolidays(upcomingEvents);
            } catch (error) {
                console.error(
                    "Unable to load Event API:",
                    error
                );

                setHolidays([]);
            } finally {
                setLoadingHolidays(false);
            }
        };

        loadHolidays();
    }, []);

    // =========================================================
    // FORMAT DATE
    // =========================================================

    const formatHolidayDate = (date) => {
        const parsedDate = attendanceCalendarDate(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return date;
        }

        return parsedDate.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    // =========================================================
    // QUICK ACTIONS
    // =========================================================

    const goToProfile = () => {
        navigate("/employee/profile");
    };

    const goToAttendance = () => {
        navigate("/employee/attendance");
    };

    const goToLeave = () => {
        navigate("/employee/leave");
    };

    const goToDocuments = () => {
        navigate("/employee/documents");
    };

    return (
        <MuiLayoutBox className="dashboard-bottom" component="div">

            {/* =====================================================
                UPCOMING HOLIDAYS
            ===================================================== */}

            <MuiLayoutBox className="holidays-card" component="section">

                <MuiLayoutBox className="bottom-card-header" component="div">

                    <MuiLayoutBox className="bottom-title-wrapper" component="div">

                        <MuiLayoutBox className="bottom-title-icon" component="div">
                            <CalendarMonthIcon />
                        </MuiLayoutBox>

                        <MuiLayoutBox component="div">
                            <MuiText component="h3" variant="h6">Upcoming Holidays</MuiText>

                            <MuiText component="p" variant="body1">
                                Upcoming active holidays
                            </MuiText>
                        </MuiLayoutBox>

                    </MuiLayoutBox>

                    

                </MuiLayoutBox>

                <MuiLayoutBox className="holiday-list" component="div">

                    {loadingHolidays ? (
                        <MuiLayoutBox className="holiday-loading" component="div">
                            <MuiLayoutBox className="holiday-skeleton" component="div"></MuiLayoutBox>
                            <MuiLayoutBox className="holiday-skeleton" component="div"></MuiLayoutBox>
                            <MuiLayoutBox className="holiday-skeleton" component="div"></MuiLayoutBox>
                        </MuiLayoutBox>
                    ) : holidays.length > 0 ? (
                        holidays.map((holiday) => (
                            <MuiLayoutBox
                                className="holiday-row"
                                key={holiday.id}
                             component="div">

                                <MuiLayoutBox className="holiday-date-box" component="div">

                                    <MuiText className="holiday-day" component="span" variant="inherit">
                                        {new Date(
                                            holiday.date
                                        ).getDate()}
                                    </MuiText>

                                    <MuiText className="holiday-month" component="span" variant="inherit">
                                        {new Date(
                                            holiday.date
                                        ).toLocaleDateString(
                                            "en-US",
                                            {
                                                month: "short",
                                            }
                                        )}
                                    </MuiText>

                                </MuiLayoutBox>

                                <MuiLayoutBox className="holiday-details" component="div">

                                    <MuiText component="strong" variant="inherit">
                                        {holiday.name}
                                    </MuiText>

                                    <MuiText component="p" variant="body1">
                                        {formatHolidayDate(
                                            holiday.date
                                        )}
                                    </MuiText>

                                </MuiLayoutBox>

                            </MuiLayoutBox>
                        ))
                    ) : (
                        <MuiLayoutBox className="no-holidays" component="div">

                            <CalendarMonthIcon />

                            <MuiText component="span" variant="inherit">
                                No upcoming holidays
                            </MuiText>

                        </MuiLayoutBox>
                    )}

                </MuiLayoutBox>

            </MuiLayoutBox>



        </MuiLayoutBox>
    );
}

export default DashboardBottom;
