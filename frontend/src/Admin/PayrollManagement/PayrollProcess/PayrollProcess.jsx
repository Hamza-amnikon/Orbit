import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Checkbox,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControl,
    IconButton,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PeopleIcon from "@mui/icons-material/People";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import DescriptionIcon from "@mui/icons-material/Description";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";

import "./PayrollProcess.css";
import "./PayrollProcess.refinement.css";
import { Typography as MuiText } from "@mui/material";
import { loadXlsx } from "../../../utils/exportLibraries";
import { createBankSalarySheet } from "./bankSalaryExport";
import { employeePayrollCurrency, formatPayrollMoney, payrollOfficeLabel, payrollRunCurrency, usePayrollCurrency } from "../payrollOffice";

import { payrollCycle, payrollProcessingError, usesPayrollCycle } from "../../../utils/payrollCycle";

const EMPLOYEE_API = `${import.meta.env.VITE_EMPLOYEE_API_BASE_URL}/api/Employee`;
const PAYROLL_API_BASE_URL = String(
    import.meta.env.VITE_PAYROLL_API_BASE_URL || ""
).replace(/\/+$/, "");
const PAYROLL_API = `${PAYROLL_API_BASE_URL}/api`;
const DOCUMENT_API_BASE_URL = String(import.meta.env.VITE_DOCUMENT_API_BASE_URL || "").replace(/\/+$/, "");

const getMonthLabel = (date) =>
    date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
    });

const currentPayrollYear = new Date().getFullYear();
const MONTHS = Array.from(
    { length: 12 },
    (_, monthIndex) => getMonthLabel(new Date(currentPayrollYear, monthIndex, 1))
);
const CURRENT_PAYROLL_MONTH = getMonthLabel(new Date());

const getValue = (object, ...keys) => {
    for (const key of keys) {
        if (object && object[key] !== undefined && object[key] !== null) {
            return object[key];
        }
    }
    return null;
};

const normalizeCalculationType = (value) => {
    const text = String(value || "Fixed Amount").trim().toLowerCase();
    if (text === "percentage" || text === "%") return "Percentage";
    if (text === "fixed" || text === "fixed amount" || text === "fixedamount") return "Fixed Amount";
    if (text === "balance") return "Balance";
    if (text === "formula") return "Formula";
    return value || "Fixed Amount";
};

const normalizeEmployee = (employee, index) => {
    const id = getValue(employee, "id", "Id", "employeeInternalId", "EmployeeInternalId");
    const employeeId = getValue(employee, "employeeId", "EmployeeId", "employeeID", "EmployeeID");
    const firstName = getValue(employee, "firstName", "FirstName", "givenName", "GivenName");
    const lastName = getValue(employee, "lastName", "LastName", "surname", "Surname", "familyName", "FamilyName");

    return {
        id: id ?? employeeId ?? index + 1,
        employeeId: employeeId ?? id ?? index + 1,
        name:
            getValue(employee, "name", "Name", "displayName", "DisplayName", "fullName", "FullName", "employeeName", "EmployeeName") ||
            [firstName, lastName].filter(Boolean).join(" ") ||
            "Unknown Employee",
        department: getValue(employee, "department", "Department") || "",
        designation: getValue(employee, "designation", "Designation", "jobTitle", "JobTitle") || "",
        status: getValue(employee, "status", "Status", "employeeStatus", "EmployeeStatus") || "",
        employeeType: getValue(employee, "employeeType", "EmployeeType", "employeeTypeName", "EmployeeTypeName") || "",
        location: getValue(employee, "location", "Location") || "",
        joiningDate: getValue(employee, "joiningDate", "JoiningDate", "dateOfJoining", "DateOfJoining") || null,
        raw: employee,
    };
};

const normalizeComponent = (component, index) => {
    const nested = getValue(component, "salaryComponent", "SalaryComponent") || {};
    return {
        salaryComponentId:
            getValue(component, "salaryComponentId", "SalaryComponentId") ??
            getValue(nested, "salaryComponentId", "SalaryComponentId"),
        componentName:
            getValue(component, "componentName", "ComponentName", "name", "Name") ||
            getValue(nested, "componentName", "ComponentName") ||
            "Salary Component",
        componentCode:
            getValue(component, "componentCode", "ComponentCode") ||
            getValue(nested, "componentCode", "ComponentCode") ||
            "",
        componentType:
            getValue(component, "componentType", "ComponentType") ||
            getValue(nested, "componentType", "ComponentType") ||
            "Earning",
        calculationType: normalizeCalculationType(
            getValue(component, "calculationType", "CalculationType")
        ),
        calculationBasedOn: getValue(component, "calculationBasedOn", "CalculationBasedOn") || "",
        value: Number(getValue(component, "value", "Value") || 0),
        amount: Number(getValue(component, "amount", "Amount") || 0),
        sequence: Number(getValue(component, "sequence", "Sequence") || index + 1),
        isActive: getValue(component, "isActive", "IsActive") !== false,
    };
};

const normalizeTemplate = (template, index = 0) => {
    const components = getValue(template, "components", "Components") || [];
    const templateId = getValue(
        template,
        "payrollTemplateId",
        "PayrollTemplateId",
        "id",
        "Id"
    );

    return {
        id: templateId ?? index + 1,
        templateName:
            getValue(template, "templateName", "TemplateName", "name", "Name") ||
            "Unnamed Template",
        employeeType: getValue(template, "employeeType", "EmployeeType") || "",
        currency: String(getValue(template, "currency", "Currency") || "INR").toUpperCase(),
        status: getValue(template, "status", "Status") || "Active",
        components: Array.isArray(components)
            ? components
                  .map(normalizeComponent)
                  .filter((component) => component.isActive)
                  .sort((a, b) => a.sequence - b.sequence)
            : [],
    };
};

const normalizeAssignment = (assignment) => ({
    employeeSalaryId: getValue(assignment, "employeeSalaryId", "EmployeeSalaryId"),
    employeeId: getValue(assignment, "employeeId", "EmployeeId"),
    payrollTemplateId: getValue(assignment, "payrollTemplateId", "PayrollTemplateId"),
    templateName: getValue(assignment, "templateName", "TemplateName") || "Unknown Template",
    currency: String(getValue(assignment, "currency", "Currency") || "INR").toUpperCase(),
    status: getValue(assignment, "status", "Status") || "Active",
    effectiveFrom: getValue(assignment, "effectiveFrom", "EffectiveFrom") || null,
    effectiveTo: getValue(assignment, "effectiveTo", "EffectiveTo") || null,
    annualCtc: Number(getValue(assignment, "annualCtc", "AnnualCtc") || 0),
    monthlyCtc: Number(getValue(assignment, "monthlyCtc", "MonthlyCtc") || 0),
});

const employeeTypesMatch = (employeeType, templateType) => {
    const normalize = (value) => String(value || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
    const employeeKey = normalize(employeeType);
    const templateKey = normalize(templateType);
    if (!employeeKey || !templateKey) return false;
    if (employeeKey === templateKey) return true;
    return ["permanent", "fulltime"].includes(employeeKey) && ["permanent", "fulltime"].includes(templateKey);
};

const normalizePayslip = (payslip) => {
    if (!payslip || typeof payslip !== "object") return null;

    const components = Array.isArray(payslip.components)
        ? payslip.components
              .map(normalizeComponent)
              .sort((a, b) => a.sequence - b.sequence)
        : [];

    return {
        ...payslip,
        employeeId: getValue(payslip, "employeeId", "EmployeeId"),
        payslipNumber: getValue(payslip, "payslipNumber", "PayslipNumber") || "",
        payrollYear: Number(getValue(payslip, "payrollYear", "PayrollYear") || 0),
        payrollMonth: Number(getValue(payslip, "payrollMonth", "PayrollMonth") || 0),
        AzureEmployeeId: getValue(payslip, "AzureEmployeeId", "AzureEmployeeId") || "",
        employeeName: getValue(payslip, "employeeName", "EmployeeName") || "",
        department: getValue(payslip, "department", "Department") || "",
        designation: getValue(payslip, "designation", "Designation") || "",
        annualCtc: Number(getValue(payslip, "annualCtc", "AnnualCtc") || 0),
        monthlyCtc: Number(getValue(payslip, "monthlyCtc", "MonthlyCtc") || 0),
        totalEarnings: Number(getValue(payslip, "totalEarnings", "TotalEarnings") || 0),
        grossSalary: Number(getValue(payslip, "grossSalary", "GrossSalary") || 0),
        totalDeductions: Number(getValue(payslip, "totalDeductions", "TotalDeductions") || 0),
        netSalary: Number(getValue(payslip, "netSalary", "NetSalary") || 0),
        status: getValue(payslip, "status", "Status") || "Generated",
        generatedDate: getValue(payslip, "generatedDate", "GeneratedDate"),
        totalDays: Number(getValue(payslip, "totalDays", "TotalDays") || 0),
        workingDays: Number(getValue(payslip, "workingDays", "WorkingDays") || 0),
        presentDays: Number(getValue(payslip, "presentDays", "PresentDays") || 0),
        absentDays: Number(getValue(payslip, "absentDays", "AbsentDays") || 0),
        halfDays: Number(getValue(payslip, "halfDays", "HalfDays") || 0),
        paidLeaveDays: Number(getValue(payslip, "paidLeaveDays", "PaidLeaveDays") || 0),
        unpaidLeaveDays: Number(getValue(payslip, "unpaidLeaveDays", "UnpaidLeaveDays") || 0),
        weeklyOffDays: Number(getValue(payslip, "weeklyOffDays", "WeeklyOffDays") || 0),
        holidayDays: Number(getValue(payslip, "holidayDays", "HolidayDays") || 0),
        // IMPORTANT: attendanceDeduction returned by older Payslip responses can be stale.
        // The authoritative processed deduction is TotalDeductions. Attendance deduction
        // is calculated below as the part of TotalDeductions not already represented by
        // payroll-component deductions. This keeps the UI consistent with the backend.
        attendanceDeduction: Number(getValue(payslip, "attendanceDeduction", "AttendanceDeduction") || 0),
        components,
        earnings: components.filter((c) => String(c.componentType).toLowerCase() === "earning"),
        deductions: components.filter((c) => String(c.componentType).toLowerCase() === "deduction"),
        otherPayments: components.filter((c) => String(c.componentType).toLowerCase() === "other payment"),
    };
};

const calculateTemplate = (template, annualCtc) => {
    const monthlyCtc = Number(annualCtc || 0) / 12;
    const calculated = [];
    let grossSalary = 0;
    let totalDeductions = 0;

    const round = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

    for (const component of template?.components || []) {
        let amount = 0;
        const type = normalizeCalculationType(component.calculationType);

        if (type === "Fixed Amount") {
            amount = Number(component.value) || 0;
        } else if (type === "Percentage") {
            let base = monthlyCtc;
            const basedOn = String(component.calculationBasedOn || "").trim().toLowerCase();
            if (basedOn && basedOn !== "monthly ctc" && basedOn !== "annual ctc") {
                const previous = calculated.find((item) =>
                    String(item.componentCode || "").trim().toLowerCase() === basedOn ||
                    String(item.componentName || "").trim().toLowerCase() === basedOn ||
                    String(item.salaryComponentId || "").trim().toLowerCase() === basedOn
                );
                if (previous) base = previous.amount;
            }
            amount = (base * Number(component.value || 0)) / 100;
        }

        amount = round(amount);
        const row = { ...component, amount };
        calculated.push(row);

        if (String(component.componentType).toLowerCase() === "deduction") {
            totalDeductions += amount;
        } else {
            grossSalary += amount;
        }
    }

    grossSalary = round(grossSalary);
    totalDeductions = round(totalDeductions);
    const netSalary = round(grossSalary - totalDeductions);

    return {
        components: calculated,
        earnings: calculated.filter((c) => String(c.componentType).toLowerCase() !== "deduction"),
        deductions: calculated.filter((c) => String(c.componentType).toLowerCase() === "deduction"),
        monthlyCtc: round(monthlyCtc),
        monthlyGrossSalary: grossSalary,
        monthlyDeductions: totalDeductions,
        monthlyNetSalary: netSalary,
    };
};

const getMonthParts = (value) => {
    const [monthName, yearText] = String(value).split(" ");
    const year = Number(yearText);
    const month = new Date(`${monthName} 1, ${year}`).getMonth() + 1;
    return { monthName, year, month };
};

const PayrollProcess = () => {
    const { hasPermission } = useAuth();
    const [currency, setCurrency] = usePayrollCurrency();
    const formatCurrency = (amount) => formatPayrollMoney(amount, currency);

    const permissionRoute = "/payroll/process";

    const canView = hasPermission(permissionRoute, "view");
    const canCreate = hasPermission(permissionRoute, "create");
    const canExport = hasPermission(permissionRoute, "export");

    const [selectedMonth, setSelectedMonth] = useState(CURRENT_PAYROLL_MONTH);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
    const [employees, setEmployees] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [payslips, setPayslips] = useState({});

    const [loading, setLoading] = useState(true);
    const [payslipsLoading, setPayslipsLoading] = useState(false);
    const [error, setError] = useState("");

    const [runDialogOpen, setRunDialogOpen] = useState(false);
    const [payrollRunning, setPayrollRunning] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [payrollRunError, setPayrollRunError] = useState("");
    const [payrollRunResult, setPayrollRunResult] = useState(null);
    const [excludedPayrollEmployeeIds, setExcludedPayrollEmployeeIds] = useState([]);
    const [payrollExclusionReason, setPayrollExclusionReason] = useState("");
    const [exportMessage, setExportMessage] = useState("");
    const [bankExportOpen, setBankExportOpen] = useState(false);
    const [bankExportError, setBankExportError] = useState("");
    const [bankExportOptions, setBankExportOptions] = useState({
        activationDate: "", paymentMethod: "", debitAccount: "", savingsCode: "", currentCode: "",
    });

    const getPayrollList = async (url) => {
        try {
            const response = await axios.get(url);
            const data = response?.data;
            return Array.isArray(data) ? data : data?.data || data?.items || data?.value || [];
        } catch (err) {
            // Treat a missing list resource as an empty collection while
            // keeping authentication and server failures visible.
            if (err?.response?.status === 404) return [];
            throw err;
        }
    };

    const loadEmployees = async () => {
        const list = await getPayrollList(EMPLOYEE_API);
        return list.map(normalizeEmployee);
    };

    const loadAssignments = async () => {
        const list = await getPayrollList(`${PAYROLL_API}/EmployeeSalaries`);
        return list.map(normalizeAssignment);
    };

    const loadTemplates = async () => {
        const list = await getPayrollList(`${PAYROLL_API}/PayrollTemplates`);
        const active = list
            .map(normalizeTemplate)
            .filter((template) => String(template.status).toLowerCase() !== "inactive");

        const detailed = await Promise.all(
            active.map(async (template) => {
                try {
                    const response = await axios.get(`${PAYROLL_API}/PayrollTemplates/${template.id}`);
                    return normalizeTemplate(response?.data || template);
                } catch {
                    return template;
                }
            })
        );
        return detailed;
    };

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setLoading(true);
            setError("");
            try {
                const [employeeList, assignmentList, templateList] = await Promise.all([
                    loadEmployees(),
                    loadAssignments(),
                    loadTemplates(),
                ]);
                if (!cancelled) {
                    setEmployees(employeeList);
                    setAssignments(assignmentList);
                    setTemplates(templateList);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err?.response?.data?.message ||
                            err?.response?.data?.title ||
                            err?.message ||
                            "Unable to load payroll data."
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();
        return () => {
            cancelled = true;
        };
    }, []);

    const loadPayslips = async (monthValue = selectedMonth) => {
        if (!employees.length) {
            setPayslips({});
            return;
        }

        const { year, month } = getMonthParts(monthValue);
        setPayslipsLoading(true);

        try {
            const results = await Promise.all(
                employees.filter((employee) => employeePayrollCurrency(employee.location) === currency)
                    .map(async (employee) => {
                    const employeeId = employee.employeeId || employee.id;
                    try {
                        const response = await axios.get(
                            `${PAYROLL_API}/Payslip/${employeeId}/${year}/${month}?currency=${currency}`
                        );
                        const data = response?.data;
                        const payslip = normalizePayslip(Array.isArray(data) ? data[0] : data);
                        return payslip ? [String(employeeId), payslip] : null;
                    } catch (err) {
                        if (err?.response?.status !== 404) {
                            console.warn(`Payslip load failed for employee ${employeeId}`, err);
                        }
                        return null;
                    }
                })
            );

            const next = {};
            results.filter(Boolean).forEach(([employeeId, payslip]) => {
                next[employeeId] = payslip;
            });
            setPayslips(next);
        } finally {
            setPayslipsLoading(false);
        }
    };

    useEffect(() => {
        if (employees.length) loadPayslips(selectedMonth);
    }, [employees, selectedMonth, currency]);

    const payrollEmployees = useMemo(() => {
        const { year, month } = getMonthParts(selectedMonth);
        const { start: periodStart, end: periodEnd } = payrollCycle(year, month);
        return assignments
            .map((assignment) => {
                const employee = employees.find(
                    (item) =>
                        String(item.id) === String(assignment.employeeId) ||
                        String(item.employeeId) === String(assignment.employeeId)
                );
                if (!employee) return null;

                if (employeePayrollCurrency(employee.location) !== currency ||
                    assignment.currency !== currency) return null;

                const effectiveFrom = new Date(assignment.effectiveFrom);
                const effectiveTo = assignment.effectiveTo ? new Date(assignment.effectiveTo) : null;
                effectiveFrom.setHours(0, 0, 0, 0);
                effectiveTo?.setHours(0, 0, 0, 0);
                if (String(assignment.status).toLowerCase() !== "active" ||
                    !Number.isFinite(effectiveFrom.getTime()) || effectiveFrom > periodStart ||
                    (effectiveTo && (!Number.isFinite(effectiveTo.getTime()) || effectiveTo < periodEnd))) return null;

                const template = templates.find(
                    (item) => String(item.id) === String(assignment.payrollTemplateId)
                );
                const preview = calculateTemplate(template, assignment.annualCtc);
                const key = String(employee.employeeId || employee.id);
                const payslip = payslips[key] && payrollRunCurrency(payslips[key]) === currency
                    ? payslips[key] : null;
                const processed = Boolean(payslip);

                // ---------------------------------------------------------
                // PROCESSED DEDUCTION BREAKDOWN
                // ---------------------------------------------------------
                // PayrollRecord.TotalDeductions is the source of truth.
                // PayrollRecordComponents contains only template deductions
                // (PF, tax, etc.). Attendance/unpaid-absence deduction is
                // intentionally stored in TotalDeductions and is not saved
                // as a synthetic component. Therefore derive the attendance
                // amount instead of trusting an older/stale Payslip field.
                const processedComponentDeductions =
                    processed
                        ? (payslip.deductions || []).reduce(
                              (sum, deduction) =>
                                  sum + (Number(deduction.amount) || 0),
                              0
                          )
                        : 0;

                const processedTotalDeductions =
                    processed
                        ? Number(payslip.totalDeductions || 0)
                        : 0;

                const derivedAttendanceDeduction =
                    processed
                        ? Math.max(
                              0,
                              Math.round(
                                  (processedTotalDeductions -
                                      processedComponentDeductions +
                                      Number.EPSILON) *
                                      100
                              ) / 100
                          )
                        : 0;

                const processedPayslip =
                    processed
                        ? {
                              ...payslip,
                              // Use the processed payroll total rather than
                              // a stale attendanceDeduction from an older
                              // Payslip calculation.
                              attendanceDeduction:
                                  derivedAttendanceDeduction,
                          }
                        : null;

                return {
                    ...employee,
                    ...assignment,
                    template,
                    templateName: assignment.templateName || template?.templateName || "No Template",
                    annualCtc: Number(processedPayslip?.annualCtc || assignment.annualCtc) || 0,
                    monthlyCtc: Number(processedPayslip?.monthlyCtc || preview.monthlyCtc) || 0,
                    earnings: processed ? processedPayslip.earnings : preview.earnings,
                    deductions: processed ? processedPayslip.deductions : preview.deductions,
                    otherPayments: processed ? processedPayslip.otherPayments : [],
                    grossSalary: processed ? processedPayslip.grossSalary : preview.monthlyGrossSalary,
                    totalDeductions: processed ? processedPayslip.totalDeductions : preview.monthlyDeductions,
                    netSalary: processed ? processedPayslip.netSalary : preview.monthlyNetSalary,
                    payslip: processedPayslip || null,
                    processed,
                };
            })
            .filter(Boolean);
    }, [assignments, employees, templates, payslips, currency, selectedMonth]);

    const assignmentsOutsidePeriod = useMemo(() => {
        const { year, month } = getMonthParts(selectedMonth);
        const { start: periodStart, end: periodEnd } = payrollCycle(year, month);
        return assignments.flatMap((assignment) => {
            const employee = employees.find((item) =>
                String(item.id) === String(assignment.employeeId) ||
                String(item.employeeId) === String(assignment.employeeId));
            if (!employee || employeePayrollCurrency(employee.location) !== currency ||
                assignment.currency !== currency || String(assignment.status).toLowerCase() !== "active") return [];
            const from = new Date(assignment.effectiveFrom);
            const to = assignment.effectiveTo ? new Date(assignment.effectiveTo) : null;
            from.setHours(0, 0, 0, 0);
            to?.setHours(0, 0, 0, 0);
            if (!Number.isFinite(from.getTime())) return [];
            if (from <= periodStart && (!to || to >= periodEnd)) return [];
            return [`${employee.name}: salary starts ${from.toLocaleDateString("en-GB")}${to ? ` and ends ${to.toLocaleDateString("en-GB")}` : ""}`];
        });
    }, [assignments, employees, currency, selectedMonth]);

    const missingSalaryEmployees = useMemo(() => {
        const { year, month } = getMonthParts(selectedMonth);
        const { start: periodStart, end: periodEnd } = payrollCycle(year, month);
        periodEnd.setHours(23, 59, 59, 999);
        const activeTemplates = templates.filter((template) =>
            String(template.status).toLowerCase() === "active" && template.currency === currency);

        return employees.filter((employee) => {
            if (employeePayrollCurrency(employee.location) !== currency) return false;
            if (String(employee.status).toLowerCase() !== "active") return false;
            const joiningDate = employee.joiningDate ? new Date(employee.joiningDate) : null;
            if (joiningDate && !Number.isNaN(joiningDate.getTime()) && joiningDate > periodEnd) return false;
            if (!activeTemplates.some((template) => employeeTypesMatch(employee.employeeType, template.employeeType))) return false;

            const employeeKeys = new Set([String(employee.id), String(employee.employeeId)]);
            return !assignments.some((assignment) => {
                if (!employeeKeys.has(String(assignment.employeeId)) || String(assignment.status).toLowerCase() !== "active") return false;
                const template = activeTemplates.find((item) => String(item.id) === String(assignment.payrollTemplateId));
                if (!template) return false;
                const effectiveFrom = assignment.effectiveFrom ? new Date(assignment.effectiveFrom) : periodStart;
                const effectiveTo = assignment.effectiveTo ? new Date(assignment.effectiveTo) : null;
                return effectiveFrom <= periodEnd && (!effectiveTo || effectiveTo >= periodStart);
            });
        }).map((employee) => ({
            employeeId: Number(employee.employeeId || employee.id),
            name: employee.name,
            employeeType: employee.employeeType,
        })).filter((employee) => Number.isInteger(employee.employeeId) && employee.employeeId > 0);
    }, [employees, assignments, templates, selectedMonth, currency]);

    useEffect(() => {
        if (!payrollEmployees.length) {
            setSelectedEmployeeId("");
            return;
        }
        const exists = payrollEmployees.some(
            (employee) => String(employee.employeeId) === String(selectedEmployeeId)
        );
        if (!exists) setSelectedEmployeeId(payrollEmployees[0].employeeId);
    }, [payrollEmployees, selectedEmployeeId]);

    const selectedEmployee = useMemo(
        () =>
            payrollEmployees.find(
                (employee) => String(employee.employeeId) === String(selectedEmployeeId)
            ) || payrollEmployees[0] || null,
        [payrollEmployees, selectedEmployeeId]
    );

    const totals = useMemo(
        () =>
            payrollEmployees.reduce(
                (total, employee) => ({
                    grossSalary: total.grossSalary + Number(employee.grossSalary || 0),
                    totalDeductions: total.totalDeductions + Number(employee.totalDeductions || 0),
                    netSalary: total.netSalary + Number(employee.netSalary || 0),
                }),
                { grossSalary: 0, totalDeductions: 0, netSalary: 0 }
            ),
        [payrollEmployees]
    );

    const processingPeriod = useMemo(() => {
        const { month, year } = getMonthParts(selectedMonth);
        const { start, end } = payrollCycle(year, month);
        const fmt = (date) =>
            date.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
        return `${fmt(start)} - ${fmt(end)}`;
    }, [selectedMonth]);

    const processedCount = payrollEmployees.filter((employee) => employee.processed).length;
    const payrollProcessed = payrollEmployees.length > 0 && processedCount === payrollEmployees.length;

    const handleRunPayroll = async () => {
        const requestedPeriod = getMonthParts(selectedMonth);
        const processingError = payrollProcessingError(requestedPeriod.year, requestedPeriod.month);
        if (processingError) { setPayrollRunError(processingError); return; }
        if (!canCreate || payrollRunning) return;
        const selectedExclusions = missingSalaryEmployees.filter((employee) =>
            excludedPayrollEmployeeIds.includes(employee.employeeId)
        );
        if (selectedExclusions.length !== missingSalaryEmployees.length) {
            setPayrollRunError("Assign a salary or explicitly select every employee without an active salary assignment for this run.");
            return;
        }
        if (selectedExclusions.length > 0 && !payrollExclusionReason.trim()) {
            setPayrollRunError("Enter a reason for excluding these employees from this payroll run.");
            return;
        }
        setPayrollRunning(true);
        setPayrollRunError("");
        setPayrollRunResult(null);

        try {
            const { year, month } = getMonthParts(selectedMonth);
            const response = await axios.post(`${PAYROLL_API}/Payroll/run`, {
                year,
                month,
                currency,
                excludedEmployees: selectedExclusions.map((employee) => ({
                    employeeId: employee.employeeId,
                    reason: payrollExclusionReason.trim(),
                })),
            });
            setPayrollRunResult(response?.data || null);
            setRunDialogOpen(false);
            await loadPayslips(selectedMonth);
        } catch (err) {
            setPayrollRunError(
                err?.response?.data?.message ||
                    err?.response?.data?.title ||
                    err?.response?.data?.error ||
                    err?.message ||
                    "Unable to process payroll."
            );
        } finally {
            setPayrollRunning(false);
        }
    };

    const handleRefresh = async () => {
        if (refreshing) return;
        setRefreshing(true);
        setError("");
        try {
            const [employeeList, assignmentList, templateList] = await Promise.all([
                loadEmployees(),
                loadAssignments(),
                loadTemplates(),
            ]);
            setEmployees(employeeList);
            setAssignments(assignmentList);
            setTemplates(templateList);
            setPayslips({});
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    err?.response?.data?.title ||
                    err?.message ||
                    "Unable to refresh payroll data."
            );
        } finally {
            setRefreshing(false);
        }
    };

    const handleExportPayroll = async () => {
        if (!canExport || exporting) return;
        setExporting(true);
        setExportMessage("");
        try {
            const XLSX = await loadXlsx();
            const headers = [
                "Employee Name",
                "Employee ID",
                "Department",
                "Designation",
                "Payslip Template",
                "Currency",
                "Annual CTC",
                "Monthly CTC",
                "Gross Salary",
                "Deductions",
                "Net Salary",
                "Status",
            ];
            const rows = payrollEmployees.map((employee) => ({
                "Employee Name": employee.name,
                "Employee ID": employee.employeeId,
                Department: employee.department || "",
                Designation: employee.designation || "",
                "Payslip Template": employee.templateName,
                Currency: currency,
                "Annual CTC": employee.annualCtc,
                "Monthly CTC": employee.monthlyCtc,
                "Gross Salary": employee.grossSalary,
                Deductions: employee.totalDeductions,
                "Net Salary": employee.netSalary,
                Status: employee.processed ? "Processed" : "Ready",
            }));
            const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
            worksheet["!cols"] = [
                { wch: 26 }, { wch: 18 }, { wch: 22 }, { wch: 24 },
                { wch: 28 }, { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
                { wch: 18 }, { wch: 18 }, { wch: 14 },
            ];
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Payroll Process");
            const summarySheet = XLSX.utils.json_to_sheet([
                {
                    "Payroll Month": selectedMonth,
                    Currency: currency,
                    "Employee Count": payrollEmployees.length,
                    "Gross Salary Total": totals.grossSalary,
                    "Deductions Total": totals.totalDeductions,
                    "Net Salary Total": totals.netSalary,
                },
            ]);
            XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");
            const safeMonth = selectedMonth.replace(/\s+/g, "_");
            XLSX.writeFile(workbook, `Payroll_Process_${safeMonth}.xlsx`);
            setExportMessage(
                payrollEmployees.length
                    ? `Payroll Excel exported for ${selectedMonth}.`
                    : `A summary workbook for ${selectedMonth} was exported. No employee assignments were available.`
            );
        } catch (err) {
            console.error("Payroll export failed:", err);
            setError("Unable to export payroll. Please try again.");
        } finally {
            setExporting(false);
        }
    };

    const handleBankSalaryExport = async () => {
        if (!canExport || exporting) return;
        setBankExportError("");
        setExportMessage("");
        if (!payrollProcessed || payslipsLoading) {
            setBankExportError("Process payroll for every listed employee before downloading the bank payment file.");
            return;
        }
        if (!DOCUMENT_API_BASE_URL) {
            setBankExportError("The Document API URL is not configured for this frontend build.");
            return;
        }
        setExporting(true);
        try {
            const payableEmployees = payrollEmployees.filter((employee) => Number(employee.payslip?.netSalary) > 0);
            if (!payableEmployees.length) throw new Error("There are no positive net salary payments to export.");
            const documentsById = {};
            const missing = [];
            await Promise.all(payableEmployees.map(async (employee) => {
                try {
                    const response = await axios.get(`${DOCUMENT_API_BASE_URL}/api/Document/employee/${employee.employeeId}`);
                    const body = response?.data;
                    documentsById[String(employee.employeeId)] = Array.isArray(body) ? body : body?.data || body?.items || [];
                } catch (err) {
                    if (err?.response?.status === 404) {
                        documentsById[String(employee.employeeId)] = [];
                    } else {
                        missing.push(employee.name);
                    }
                }
            }));
            if (missing.length) throw new Error(`Could not load bank documents for: ${missing.join(", ")}. Try again.`);
            const XLSX = await loadXlsx();
            const worksheet = createBankSalarySheet(XLSX, payableEmployees, documentsById, bankExportOptions, selectedMonth);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
            XLSX.writeFile(workbook, `Salary_Bank_Format_${selectedMonth.replace(/\s+/g, "_")}.xlsx`);
            setBankExportOpen(false);
            setExportMessage(`Bank salary format exported for ${selectedMonth}: ${payableEmployees.length} payments.`);
        } catch (err) {
            setBankExportError(err?.message || "Unable to export the bank salary format.");
        } finally {
            setExporting(false);
        }
    };

    if (!canView) {
        return (
            <Box className="pr-payroll-process-page" sx={{ padding: "60px", textAlign: "center" }}>
                <Typography variant="h5">Access Denied</Typography>
                <Typography sx={{ mt: 1 }}>You do not have permission to access this page.</Typography>
            </Box>
        );
    }

    if (loading) {
        return (
            <Box className="pr-payroll-process-page">
                <Box className="pr-payroll-loading-state">
                    <CircularProgress size={22} />
                    <Typography>Loading Employee Payroll...</Typography>
                </Box>
            </Box>
        );
    }

    return (
        <Box className="pr-payroll-process-page">
            <Box className="pr-payroll-process-header">
                <Box className="pr-payroll-title-area">
                    <IconButton className="pr-payroll-back-button" onClick={() => window.history.back()}>
                        <ArrowBackIcon />
                    </IconButton>
                    <Box>
                        <Typography className="pr-payroll-process-title">Payroll Process</Typography>
                        <Typography className="pr-payroll-process-subtitle">
                            Calculate and process employee salaries using assigned payslip templates.
                        </Typography>
                    </Box>
                </Box>

                <Stack className="pr-payroll-header-actions" direction="row" spacing={1.25}>
                    <FormControl size="small" className="pr-payroll-month-select">
                        <InputLabel id="payroll-office-label">Office</InputLabel>
                        <Select labelId="payroll-office-label" value={currency} label="Office"
                            onChange={(event) => { setCurrency(event.target.value); setPayrollRunResult(null); setPayrollRunError(""); }}>
                            <MenuItem value="INR">{payrollOfficeLabel("INR")}</MenuItem>
                            <MenuItem value="AED">{payrollOfficeLabel("AED")}</MenuItem>
                        </Select>
                    </FormControl>
                    <FormControl size="small" className="pr-payroll-month-select">
                        <InputLabel id="payroll-month-label">Payroll Month</InputLabel>
                        <Select
                            labelId="payroll-month-label"
                            value={selectedMonth}
                            label="Payroll Month"
                            onChange={(event) => {
                                setSelectedMonth(event.target.value);
                                setPayslips({});
                                setPayrollRunResult(null);
                                setPayrollRunError("");
                            }}
                        >
                            {MONTHS.map((month) => (
                                <MenuItem key={month} value={month}>{month}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    {canExport && (
                        <Button
                            className="pr-export-payroll-button"
                            variant="outlined"
                            startIcon={<FileDownloadOutlinedIcon />}
                            onClick={handleExportPayroll}
                            disabled={exporting}
                        >
                            {exporting ? "Exporting…" : "Export Page Excel"}
                        </Button>
                    )}
                    {canExport && (
                        <Button
                            className="pr-export-payroll-button"
                            variant="outlined"
                            startIcon={<FileDownloadOutlinedIcon />}
                            onClick={() => {
                                setBankExportError("");
                                setBankExportOptions({ activationDate: "", paymentMethod: "", debitAccount: "", savingsCode: "", currentCode: "" });
                                setBankExportOpen(true);
                            }}
                            disabled={currency === "AED" || exporting || payslipsLoading || !payrollEmployees.length}
                        >
                            Bank Salary Format
                        </Button>
                    )}
                    <Button
                        className="pr-refresh-payroll-button"
                        variant="outlined"
                        startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshOutlinedIcon />}
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        Refresh
                    </Button>
                    {canCreate && (
                        <Button
                            className="pr-run-payroll-button"
                            variant="contained"
                            startIcon={<PlayArrowIcon />}
                            onClick={() => setRunDialogOpen(true)}
                            disabled={!payrollEmployees.length || payrollRunning}
                        >
                            Run Payroll
                        </Button>
                    )}
                </Stack>
            </Box>

            {exportMessage && (
                <Alert className="pr-export-success" severity="success" variant="outlined">
                    {exportMessage}
                </Alert>
            )}
            {error && <Typography className="pr-payroll-api-error">{error}</Typography>}
            {assignmentsOutsidePeriod.length > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    The following salary assignments do not cover the full {selectedMonth} payroll period: {assignmentsOutsidePeriod.join("; ")}. Review their effective dates before running payroll.
                </Alert>
            )}

            <Box className="pr-payroll-summary-grid">
                <Card className="pr-payroll-summary-card"><CardContent><Box className="pr-summary-card-content"><Box><Typography className="pr-summary-label">Employees</Typography><Typography className="pr-summary-value">{payrollEmployees.length}</Typography><Typography className="pr-summary-helper">Eligible employees for {selectedMonth}</Typography></Box><Box className="pr-summary-icon pr-summary-icon-blue"><PeopleIcon /></Box></Box></CardContent></Card>
                <Card className="pr-payroll-summary-card"><CardContent><Box className="pr-summary-card-content"><Box><Typography className="pr-summary-label">Gross Salary</Typography><Typography className="pr-summary-value">{formatCurrency(totals.grossSalary)}</Typography><Typography className="pr-summary-helper">Backend payroll / template preview</Typography></Box><Box className="pr-summary-icon pr-summary-icon-green"><AccountBalanceWalletIcon /></Box></Box></CardContent></Card>
                <Card className="pr-payroll-summary-card"><CardContent><Box className="pr-summary-card-content"><Box><Typography className="pr-summary-label">Total Deductions</Typography><Typography className="pr-summary-value pr-deduction-value">{formatCurrency(totals.totalDeductions)}</Typography><Typography className="pr-summary-helper">Payroll deductions</Typography></Box><Box className="pr-summary-icon pr-summary-icon-orange"><ReceiptLongIcon /></Box></Box></CardContent></Card>
                <Card className="pr-payroll-summary-card"><CardContent><Box className="pr-summary-card-content"><Box><Typography className="pr-summary-label">Net Salary</Typography><Typography className="pr-summary-value pr-net-value">{formatCurrency(totals.netSalary)}</Typography><Typography className="pr-summary-helper">Total amount payable</Typography></Box><Box className="pr-summary-icon pr-summary-icon-purple"><TrendingUpIcon /></Box></Box></CardContent></Card>
            </Box>

            <Card className="pr-process-card">
                <CardContent>
                    <Box className="pr-section-header">
                        <Box>
                            <Typography className="pr-section-title">Payroll Configuration</Typography>
                            <Typography className="pr-section-subtitle">Review the payroll period before processing.</Typography>
                        </Box>
                        <Chip
                            className={payrollProcessed ? "pr-status-chip pr-status-completed" : "pr-status-chip pr-status-ready"}
                            label={payrollProcessed ? "Processed" : !payrollEmployees.length ? "No eligible employees" : processedCount ? `${processedCount} Processed` : "Ready"}
                            size="small"
                        />
                    </Box>
                    {usesPayrollCycle(getMonthParts(selectedMonth).year, getMonthParts(selectedMonth).month) && (
                        <Alert severity="info" sx={{ mb: 2 }}>
                            Attendance cycle: 26th–25th. Automatic payroll and payslip generation: 26th at 10:00 PM India time. Complete attendance and leave corrections by 11:59 PM India time on the 25th and within the seven-day regularization limit. The scheduled salary release date is unchanged; late or incomplete records do not postpone it.
                        </Alert>
                    )}
                    {getMonthParts(selectedMonth).year === 2026 && getMonthParts(selectedMonth).month === 12 && (
                        <Alert severity="warning" sx={{ mb: 2 }}>December uses 26 November–25 December. Review any overlap with November payroll before processing.</Alert>
                    )}
                    <Box className="pr-configuration-grid">
                        <Box className="pr-configuration-box"><Typography className="pr-configuration-label">Payroll Month</Typography><Typography className="pr-configuration-value">{selectedMonth}</Typography></Box>
                        <Box className="pr-configuration-box"><Typography className="pr-configuration-label">Payroll Period</Typography><Typography className="pr-configuration-value">Monthly</Typography></Box>
                        <Box className="pr-configuration-box pr-configuration-box-wide"><Typography className="pr-configuration-label">Processing Period</Typography><Typography className="pr-configuration-value">{processingPeriod}</Typography></Box>
                    </Box>
                </CardContent>
            </Card>

            <Card className="pr-process-card">
                <CardContent>
                    <Box className="pr-section-header">
                        <Box><Typography className="pr-section-title">Employee Payroll</Typography><Typography className="pr-section-subtitle">Salary is automatically calculated using each employee's assigned payslip template.</Typography></Box>
                        <Typography className="pr-employee-count">{payrollEmployees.length} Employees</Typography>
                    </Box>

                    {payslipsLoading && <Box className="pr-payroll-loading-state pr-payroll-inline-loading"><CircularProgress size={18} /><Typography>Loading processed payslips...</Typography></Box>}

                    <TableContainer className="pr-payroll-table-container">
                        <Table>
                            <TableHead><TableRow>
                                <TableCell>Employee</TableCell>
                                <TableCell>Payslip Template</TableCell>
                                <TableCell align="right">Annual CTC</TableCell>
                                <TableCell align="right">Gross Salary</TableCell>
                                <TableCell align="right">Deductions</TableCell>
                                <TableCell align="right">Net Salary</TableCell>
                                <TableCell align="center">Status</TableCell>
                            </TableRow></TableHead>
                            <TableBody>
                                {payrollEmployees.map((employee) => (
                                    <TableRow
                                        key={employee.employeeId}
                                        className={String(selectedEmployeeId) === String(employee.employeeId) ? "pr-selected-payroll-row" : ""}
                                        onClick={() => setSelectedEmployeeId(employee.employeeId)}
                                    >
                                        <TableCell><Typography className="pr-employee-name">{employee.name}</Typography><Typography className="pr-employee-meta">{employee.employeeId} • {employee.department}</Typography></TableCell>
                                        <TableCell><Box className="pr-template-cell"><Box className="pr-template-icon"><DescriptionIcon /></Box><Box><Typography className="pr-template-name">{employee.templateName}</Typography><Typography className="pr-template-helper">{employee.processed ? "Processed payslip" : "Applied automatically"}</Typography></Box></Box></TableCell>
                                        <TableCell align="right"><Typography className="pr-money-primary">{formatCurrency(employee.annualCtc)}</Typography><Typography className="pr-money-secondary">{formatCurrency(employee.monthlyCtc)} / month</Typography></TableCell>
                                        <TableCell align="right"><Typography className="pr-money-primary">{formatCurrency(employee.grossSalary)}</Typography></TableCell>
                                        <TableCell align="right"><Typography className="pr-deduction-table-value">-{formatCurrency(employee.totalDeductions)}</Typography></TableCell>
                                        <TableCell align="right"><Typography className="pr-net-table-value">{formatCurrency(employee.netSalary)}</Typography></TableCell>
                                        <TableCell align="center"><Chip className={employee.processed ? "pr-employee-status-chip pr-completed" : "pr-employee-status-chip"} size="small" icon={employee.processed ? <CheckCircleIcon /> : undefined} label={employee.processed ? "Processed" : "Ready"} /></TableCell>
                                    </TableRow>
                                ))}
                                {!payrollEmployees.length && !payslipsLoading && (
                                    <TableRow>
                                        <TableCell className="pr-payroll-empty-cell" colSpan={7}>
                                            <Box className="pr-payroll-empty-state">
                                                <Box className="pr-payroll-empty-icon"><PeopleIcon /></Box>
                                                <Typography className="pr-payroll-empty-title">No eligible salary assignments for {selectedMonth}</Typography>
                                                <Typography className="pr-payroll-empty-description">
                                                    {assignmentsOutsidePeriod.length
                                                        ? "Review the effective dates shown above before processing this month."
                                                        : "Assign employees to an active payslip template to see payroll calculations here."}
                                                </Typography>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </CardContent>
            </Card>

            {selectedEmployee && (
                <Card className="pr-process-card pr-salary-calculation-card">
                    <CardContent>
                        <Box className="pr-section-header">
                            <Box><Typography className="pr-section-title">Salary Calculation</Typography><Typography className="pr-section-subtitle">{selectedEmployee.processed ? "Processed payroll values returned by the backend." : "Preview based on the employee's assigned payslip template."}</Typography></Box>
                            <Stack direction="row" spacing={1}>
                                <Chip className="pr-template-chip" icon={<DescriptionIcon />} label={selectedEmployee.templateName} />
                                {selectedEmployee.processed && <Chip className="pr-processed-payslip-chip" icon={<CheckCircleIcon />} label={selectedEmployee.payslip?.status || "Generated"} />}
                            </Stack>
                        </Box>

                        <Box className="pr-selected-employee-card">
                            <Box className="pr-selected-employee-avatar">{(selectedEmployee.name || "N").charAt(0).toUpperCase()}</Box>
                            <Box>
                                <Typography className="pr-selected-employee-name">{selectedEmployee.name}</Typography>
                                <Typography className="pr-selected-employee-meta">{selectedEmployee.employeeId} • {selectedEmployee.department || "—"}</Typography>
                                {selectedEmployee.processed && selectedEmployee.payslip?.payslipNumber && <Typography className="pr-selected-payslip-number">{selectedEmployee.payslip.payslipNumber}</Typography>}
                            </Box>
                            <Box className="pr-selected-employee-ctc">
                                <Typography className="pr-ctc-label">Annual CTC</Typography>
                                <Typography className="pr-ctc-value">{formatCurrency(selectedEmployee.annualCtc)}</Typography>
                                <Typography className="pr-ctc-monthly">{formatCurrency(selectedEmployee.monthlyCtc)} / month</Typography>
                            </Box>
                        </Box>

                        <Box className="pr-calculation-grid">
                            <Box className="pr-calculation-section">
                                <Typography className="pr-calculation-section-title">Earnings</Typography>
                                <Typography className="pr-calculation-section-helper">Salary components from the assigned payslip template.</Typography>
                                <Box className="pr-calculation-list">
                                    {selectedEmployee.earnings.map((earning, index) => (
                                        <Box className="pr-calculation-row" key={`${earning.componentName}-${index}`}>
                                            <Box><Typography className="pr-calculation-component">{earning.componentName}</Typography><Typography className="pr-calculation-rule">{earning.calculationType || "Payroll"}{earning.calculationType === "Percentage" ? ` • ${earning.value}%` : ""}</Typography></Box>
                                            <Typography className="pr-calculation-amount">{formatCurrency(earning.amount)}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                                <Divider className="pr-calculation-divider" />
                                <Box className="pr-calculation-total-row"><Typography>Gross Salary</Typography><Typography>{formatCurrency(selectedEmployee.grossSalary)}</Typography></Box>
                            </Box>

                            <Box className="pr-calculation-section">
                                <Typography className="pr-calculation-section-title">Deductions</Typography>
                                <Typography className="pr-calculation-section-helper">Deductions returned by payroll processing.</Typography>
                                <Box className="pr-calculation-list">
                                    {selectedEmployee.deductions.map((deduction, index) => (
                                        <Box className="pr-calculation-row" key={`${deduction.componentName}-${index}`}>
                                            <Box><Typography className="pr-calculation-component">{deduction.componentName}</Typography><Typography className="pr-calculation-rule">{deduction.calculationType || "Payroll deduction"}{deduction.calculationType === "Percentage" ? ` • ${deduction.value}%` : ""}</Typography></Box>
                                            <Typography className="pr-calculation-amount pr-deduction-text">-{formatCurrency(deduction.amount)}</Typography>
                                        </Box>
                                    ))}
                                    {selectedEmployee.processed && selectedEmployee.deductions.length === 0 && Math.max(
                                        0,
                                        Number(selectedEmployee.totalDeductions || 0) - Number(selectedEmployee.payslip?.attendanceDeduction || 0)
                                    ) > 0 && (
                                        <Box className="pr-calculation-row pr-backend-deduction-row">
                                            <Box><Typography className="pr-calculation-component">Payroll Deductions</Typography><Typography className="pr-calculation-rule">Returned by payroll processing</Typography></Box>
                                            <Typography className="pr-calculation-amount pr-deduction-text">-{formatCurrency(Math.max(
                                                0,
                                                Number(selectedEmployee.totalDeductions || 0) - Number(selectedEmployee.payslip?.attendanceDeduction || 0)
                                            ))}</Typography>
                                        </Box>
                                    )}
                                    {selectedEmployee.processed && Number(selectedEmployee.payslip?.attendanceDeduction) > 0 && (
                                        <Box className="pr-calculation-row">
                                            <Box><Typography className="pr-calculation-component">Attendance Deduction</Typography><Typography className="pr-calculation-rule">Leave / attendance adjustment</Typography></Box>
                                            <Typography className="pr-calculation-amount pr-deduction-text">-{formatCurrency(selectedEmployee.payslip.attendanceDeduction)}</Typography>
                                        </Box>
                                    )}
                                </Box>
                                <Divider className="pr-calculation-divider" />
                                <Box className="pr-calculation-total-row"><Typography>Total Deductions</Typography><Typography className="pr-deduction-text">-{formatCurrency(selectedEmployee.totalDeductions)}</Typography></Box>
                            </Box>
                        </Box>

                        {selectedEmployee.processed && selectedEmployee.otherPayments?.length > 0 && (
                            <Box className="pr-calculation-section">
                                <Typography className="pr-calculation-section-title">Other payments</Typography>
                                <Typography className="pr-calculation-section-helper">Advance amounts included in this payroll, shown separately from gross salary.</Typography>
                                <Box className="pr-calculation-list">
                                    {selectedEmployee.otherPayments.map((payment, index) => (
                                        <Box className="pr-calculation-row" key={`${payment.componentCode}-${index}`}>
                                            <Typography className="pr-calculation-component">{payment.componentName}</Typography>
                                            <Typography className="pr-calculation-amount">{formatCurrency(payment.amount)}</Typography>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        )}

                        <Box className="pr-net-salary-panel"><Box><Typography className="pr-net-salary-label">Net Salary</Typography><Typography className="pr-net-salary-helper">Gross salary plus other payments, minus total deductions</Typography></Box><Typography className="pr-net-salary-amount">{formatCurrency(selectedEmployee.netSalary)}</Typography></Box>

                        {selectedEmployee.processed && (
                            <Box className="pr-payroll-attendance-grid">
                                <Box><MuiText component="span" variant="inherit">Total Days</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.totalDays ?? 0}</MuiText></Box>
                                <Box><MuiText component="span" variant="inherit">Working Days</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.workingDays ?? 0}</MuiText></Box>
                                <Box><MuiText component="span" variant="inherit">Present</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.presentDays ?? 0}</MuiText></Box>
                                <Box><MuiText component="span" variant="inherit">Absent</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.absentDays ?? 0}</MuiText></Box>
                                <Box><MuiText component="span" variant="inherit">Paid Leave</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.paidLeaveDays ?? 0}</MuiText></Box>
                                <Box><MuiText component="span" variant="inherit">Unpaid Leave</MuiText><MuiText component="strong" variant="inherit">{selectedEmployee.payslip?.unpaidLeaveDays ?? 0}</MuiText></Box>
                            </Box>
                        )}

                        <Box className="pr-calculation-info"><InfoOutlinedIcon /><Typography>{selectedEmployee.processed ? "The values shown above are the processed payroll values returned by the Payslip API, including backend deductions and payroll adjustments." : "Salary values are previewed from the Employee Payroll assignment and payslip template. Final deductions and payroll adjustments are applied during processing."}</Typography></Box>
                    </CardContent>
                </Card>
            )}

            {payrollRunResult && <Box className="pr-payroll-run-result"><Box className="pr-payroll-run-result-icon"><CheckCircleIcon /></Box><Box><Typography className="pr-payroll-run-result-title">Payroll processed successfully</Typography><Typography className="pr-payroll-run-result-text">{selectedMonth} payroll was processed by the backend.</Typography></Box></Box>}

            <Dialog className="pr-run-payroll-dialog spark-dialog-sized spark-dialog--form" open={runDialogOpen && canCreate} onClose={() => !payrollRunning && setRunDialogOpen(false)} fullWidth maxWidth="sm">
                <DialogTitle>Run Payroll</DialogTitle>
                <DialogContent>
                    <Box className="pr-dialog-content">
                        <Box className="pr-dialog-icon"><CalendarTodayIcon /></Box>
                        <Typography className="pr-dialog-title">Process {selectedMonth} {payrollOfficeLabel(currency)} Payroll?</Typography>
                        <Typography className="pr-dialog-description">These amounts are template previews. Final pay uses recorded attendance and may include absence, leave, reimbursement, or advance adjustments.</Typography>
                        <Box className="pr-dialog-summary">
                            <Box className="pr-dialog-summary-row"><Typography>Employees</Typography><Typography>{payrollEmployees.length}</Typography></Box>
                            {excludedPayrollEmployeeIds.length > 0 && <Box className="pr-dialog-summary-row"><Typography>Excluded for this run</Typography><Typography>{missingSalaryEmployees.filter((employee) => excludedPayrollEmployeeIds.includes(employee.employeeId)).length}</Typography></Box>}
                            <Box className="pr-dialog-summary-row"><Typography>Template Gross Salary</Typography><Typography>{formatCurrency(totals.grossSalary)}</Typography></Box>
                            <Box className="pr-dialog-summary-row"><Typography>Template Deductions</Typography><Typography className="pr-deduction-text">{formatCurrency(totals.totalDeductions)}</Typography></Box>
                            <Divider />
                            <Box className="pr-dialog-summary-row pr-dialog-total"><Typography>Preview Net Before Attendance</Typography><Typography>{formatCurrency(totals.netSalary)}</Typography></Box>
                        </Box>
                        {missingSalaryEmployees.length > 0 && (
                            <Alert severity="warning" sx={{ mt: 2, alignItems: "flex-start" }}>
                                <Typography fontWeight={700} sx={{ mb: 0.5 }}>No active salary assignment</Typography>
                                <Typography variant="body2" sx={{ mb: 1.25 }}>
                                    Select each employee to omit from this run. An excluded employee receives no payslip, salary payment, reimbursement, or advance transaction in this month. Their employee status and salary records remain unchanged.
                                </Typography>
                                <Stack spacing={0.25}>
                                    {missingSalaryEmployees.map((employee) => (
                                        <Box key={employee.employeeId} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                            <Checkbox
                                                size="small"
                                                checked={excludedPayrollEmployeeIds.includes(employee.employeeId)}
                                                onChange={(event) => setExcludedPayrollEmployeeIds((current) => event.target.checked
                                                    ? [...current, employee.employeeId]
                                                    : current.filter((id) => id !== employee.employeeId))}
                                                inputProps={{ "aria-label": `Exclude ${employee.name} from this payroll run` }}
                                            />
                                            <Typography variant="body2">{employee.name} · {employee.employeeId}{employee.employeeType ? ` · ${employee.employeeType}` : ""}</Typography>
                                        </Box>
                                    ))}
                                </Stack>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label="Reason for this one-run exclusion"
                                    value={payrollExclusionReason}
                                    onChange={(event) => setPayrollExclusionReason(event.target.value)}
                                    disabled={excludedPayrollEmployeeIds.length === 0}
                                    inputProps={{ maxLength: 500 }}
                                    sx={{ mt: 1.5, bgcolor: "background.paper" }}
                                />
                                <Typography variant="caption" display="block" sx={{ mt: 0.75 }}>
                                    Exclusions are recorded with this payroll run. Remaining employees without salary assignments will keep payroll blocked.
                                </Typography>
                            </Alert>
                        )}
                    </Box>
                </DialogContent>
                {payrollRunError && <Box className="pr-payroll-run-error"><Typography>{payrollRunError}</Typography></Box>}
                <DialogActions className="pr-dialog-actions">
                    <Button onClick={() => setRunDialogOpen(false)} variant="outlined" disabled={payrollRunning}>Cancel</Button>
                    <Button onClick={handleRunPayroll} variant="contained" startIcon={payrollRunning ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />} disabled={payrollRunning || !payrollEmployees.length || (missingSalaryEmployees.length > 0 && (missingSalaryEmployees.some((employee) => !excludedPayrollEmployeeIds.includes(employee.employeeId)) || !payrollExclusionReason.trim()))}>{payrollRunning ? "Processing..." : "Run Payroll"}</Button>
                </DialogActions>
            </Dialog>
            <Dialog className="pr-bank-salary-dialog spark-dialog-sized spark-dialog--form" open={bankExportOpen && canExport} onClose={() => !exporting && setBankExportOpen(false)} fullWidth maxWidth="sm">
                <DialogTitle>Download bank salary format</DialogTitle>
                <DialogContent>
                    <Typography sx={{ mb: 2 }}>
                        {selectedMonth} processed net pay will be exported using approved employee bank documents.
                        Enter the bank upload values before downloading. Review the file before submitting it to the bank.
                    </Typography>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField label="Activation Date" type="date" value={bankExportOptions.activationDate} onChange={(event) => setBankExportOptions((old) => ({ ...old, activationDate: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} required fullWidth />
                        <TextField label="Payment Method Name / Code" value={bankExportOptions.paymentMethod} onChange={(event) => setBankExportOptions((old) => ({ ...old, paymentMethod: event.target.value }))} required fullWidth />
                        <TextField label="Debit Account No" value={bankExportOptions.debitAccount} onChange={(event) => setBankExportOptions((old) => ({ ...old, debitAccount: event.target.value }))} slotProps={{ htmlInput: { inputMode: "numeric" } }} required fullWidth />
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                            <TextField label="Savings Account Type Code" value={bankExportOptions.savingsCode} onChange={(event) => setBankExportOptions((old) => ({ ...old, savingsCode: event.target.value }))} fullWidth />
                            <TextField label="Current Account Type Code" value={bankExportOptions.currentCode} onChange={(event) => setBankExportOptions((old) => ({ ...old, currentCode: event.target.value }))} fullWidth />
                        </Stack>
                    </Stack>
                    {bankExportError && <Alert severity="error" sx={{ mt: 2 }}>{bankExportError}</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBankExportOpen(false)} disabled={exporting}>Cancel</Button>
                    <Button onClick={handleBankSalaryExport} variant="contained" disabled={exporting} startIcon={exporting ? <CircularProgress size={16} color="inherit" /> : <FileDownloadOutlinedIcon />}>
                        {exporting ? "Preparing…" : "Download Excel"}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default PayrollProcess;
