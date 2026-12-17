import React, { useEffect, useState } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Select,
    MenuItem,
    TextField,
    IconButton,
    Typography,
    Divider,
} from "@mui/material";

import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";

import "./CompOff.css";
import { Box as MuiLayoutBox } from "@mui/material";
import { indiaDateKey } from "../../../utils/indiaTime";

const EMPLOYEE_API = `${import.meta.env.VITE_EMPLOYEE_API_BASE_URL}/api/Employee`;
const COMPOFF_API = `${import.meta.env.VITE_LEAVE_API_BASE_URL}/api/CompOff`;

function CompOff({ open, onClose }) {
    const [employees, setEmployees] = useState([]);
    const [employeeId, setEmployeeId] = useState("");
    const [workedDate, setWorkedDate] = useState("");
    const [days, setDays] = useState("");
    const [reason, setReason] = useState("");

    useEffect(() => {
        if (!open) return;

        const loadEmployees = async () => {
            try {
                const response = await fetch(EMPLOYEE_API);

                if (!response.ok) {
                    throw new Error("Failed to load employees");
                }

                const data = await response.json();

                setEmployees(data);
            } catch (error) {
                console.error("Employee API Error:", error);
            }
        };

        loadEmployees();
    }, [open]);

    const selectedEmployee = employees.find(
        (employee) =>
            String(employee.azureEmployeeId) === String(employeeId)
    );

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!selectedEmployee || !workedDate || !days || !reason) {
            return;
        }

        try {
            const response = await fetch(COMPOFF_API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    employeeId: selectedEmployee.employeeId,
                    azureEmployeeId: selectedEmployee.azureEmployeeId,
                    employeeName: selectedEmployee.employeeName,
                    workedDate: workedDate,
                    days: Number(days),
                    reason: reason,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to add Comp-Off"
                );
            }

            console.log("Comp-Off added successfully:", data);

            onClose();
        } catch (error) {
            console.error("Comp-Off API Error:", error);
        }
    };

    return (
        <Dialog
            className="compoff-dialog spark-dialog-sized spark-dialog--form"
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="sm"
            slotProps={{
                backdrop: {
                    className: "compoff-backdrop",
                },
            }}
        >
            {/* HEADER */}

            <DialogTitle className="compoff-header">
                <MuiLayoutBox component="div">
                    <Typography className="compoff-title">
                        Add Comp-Off
                    </Typography>

                    <Typography className="compoff-subtitle">
                        Assign compensatory leave. Unused days lapse 40 days after assignment.
                    </Typography>
                </MuiLayoutBox>

                <IconButton
                    className="compoff-close"
                    onClick={onClose}
                    size="small"
                >
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>

            <Divider />

            {/* FORM */}

            <MuiLayoutBox onSubmit={handleSubmit} component="form">
                <DialogContent className="compoff-content">

                    {/* SECTION TITLE */}

                    <Typography className="compoff-section-title">
                        Comp-Off Details
                    </Typography>

                    {/* FORM GRID */}

                    <MuiLayoutBox className="compoff-form-grid" component="div">

                        {/* EMPLOYEE ID */}

                        <MuiLayoutBox className="compoff-field" component="div">

                            <Typography className="compoff-label">
                                Employee ID *
                            </Typography>

                            <Select
                                className="compoff-select"
                                value={employeeId}
                                onChange={(event) =>
                                    setEmployeeId(event.target.value)
                                }
                                displayEmpty
                                fullWidth
                                size="small"
                            >
                                <MenuItem value="">
                                    Select Employee ID
                                </MenuItem>

                                {employees.map((employee) => (
                                    <MenuItem
                                        key={employee.employeeId}
                                        value={employee.azureEmployeeId}
                                    >
                                        {`${employee.azureEmployeeId} — ${employee.employeeName || "Name unavailable"}`}
                                    </MenuItem>
                                ))}
                            </Select>

                        </MuiLayoutBox>

                        {/* EMPLOYEE NAME */}

                        <MuiLayoutBox className="compoff-field" component="div">

                            <Typography className="compoff-label">
                                Employee Name
                            </Typography>

                            <TextField
                                className="compoff-textfield compoff-employee-name"
                                value={
                                    selectedEmployee?.employeeName || ""
                                }
                                placeholder="Employee Name"
                                fullWidth
                                size="small"
                                disabled
                            />

                        </MuiLayoutBox>

                        {/* WORKED DATE */}

                        <MuiLayoutBox className="compoff-field" component="div">

                            <Typography className="compoff-label">
                                Worked Date *
                            </Typography>

<TextField
    className="compoff-textfield compoff-date"
    type="date"
    value={workedDate}
    onChange={(event) =>
        setWorkedDate(event.target.value)
    }
    fullWidth
    size="small"
    slotProps={{
        htmlInput: {
            max: indiaDateKey(),
        },
    }}
/>

                        </MuiLayoutBox>

                        {/* COMPOFF DAYS */}

                        <MuiLayoutBox className="compoff-field" component="div">

                            <Typography className="compoff-label">
                                Comp-Off Days *
                            </Typography>

                            <TextField
                                className="compoff-textfield compoff-days"
                                type="text"
                                value={days}
                                onChange={(event) => {
                                    const value = event.target.value;

                                    if (/^\d*\.?\d*$/.test(value)) {
                                        setDays(value);
                                    }
                                }}
                                placeholder="Enter days"
                                fullWidth
                                size="small"
                                slotProps={{ htmlInput: {
                                    inputMode: "decimal",
                                } }}
                            />

                        </MuiLayoutBox>

                    </MuiLayoutBox>

                    {/* REASON */}

                    <MuiLayoutBox className="compoff-reason" component="div">

                        <Typography className="compoff-label">
                            Reason *
                        </Typography>

                        <TextField
                            className="compoff-textfield"
                            value={reason}
                            onChange={(event) =>
                                setReason(event.target.value)
                            }
                            placeholder="Enter reason for comp-off"
                            fullWidth
                            size="small"
                            multiline
                            rows={3}
                        />

                    </MuiLayoutBox>

                </DialogContent>

                <Divider />

                {/* FOOTER */}

                <DialogActions className="compoff-footer">

                    <Button
                        className="compoff-cancel-button"
                        variant="outlined"
                        onClick={onClose}
                    >
                        Cancel
                    </Button>

                    <Button
                        className="compoff-submit-button"
                        type="submit"
                        variant="contained"
                        startIcon={<AddCircleOutlineRoundedIcon />}
                    >
                        Add Comp-Off
                    </Button>

                </DialogActions>
            </MuiLayoutBox>
        </Dialog>
    );
}

export default CompOff;
