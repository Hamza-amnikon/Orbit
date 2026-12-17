import { indiaDateKey } from "../../../utils/indiaTime";
import { MuiTableBodyMigration, MuiTableCellMigration, MuiTableHeadMigration, MuiTableMigration, MuiTableRowMigration } from "../../../components/ui/MuiCompat.jsx";
import React, { useEffect, useMemo, useState } from "react";

import {
    Box,
    Button,
    Card,
    CardContent,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    Alert,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Select,
    TextField,
    Snackbar,
    Typography,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";

import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { loadXlsx } from "../../../utils/exportLibraries";
import { employeePayrollCurrency, usePayrollCurrency } from "../payrollOffice";

import "./EmployeesPayroll.css";
import { Typography as MuiText } from "@mui/material";

/* =========================================================
   API
========================================================= */

const EMPLOYEE_API =
    `${import.meta.env.VITE_EMPLOYEE_API_BASE_URL}/api/Employee`;

const PAYROLL_API_BASE_URL = String(
    import.meta.env.VITE_PAYROLL_API_BASE_URL || ""
).replace(/\/+$/, "");
const PAYROLL_API = `${PAYROLL_API_BASE_URL}/api`;

const EMPLOYEE_SALARIES_API =
    `${PAYROLL_API}/EmployeeSalaries`;

const PAYROLL_TEMPLATES_API =
    `${PAYROLL_API}/PayrollTemplates`;


/* =========================================================
   HELPERS
========================================================= */

const getValue = (object, ...keys) => {
    for (const key of keys) {
        if (
            object &&
            object[key] !== undefined &&
            object[key] !== null
        ) {
            return object[key];
        }
    }

    return null;
};


const formatMoney = (value, currency = "INR") => {
    const code = String(currency || "INR").trim().toUpperCase();
    return new Intl.NumberFormat(code === "AED" ? "en-AE" : "en-IN", {
        style: "currency",
        currency: code,
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
};


const normalizeCalculationType = (value) => {
    if (!value) {
        return "Fixed Amount";
    }

    const normalized = String(value)
        .trim()
        .toLowerCase();

    if (
        normalized === "percentage" ||
        normalized === "%"
    ) {
        return "Percentage";
    }

    if (
        normalized === "fixed" ||
        normalized === "fixed amount" ||
        normalized === "fixedamount"
    ) {
        return "Fixed Amount";
    }

    if (normalized === "balance") {
        return "Balance";
    }

    if (normalized === "formula") {
        return "Formula";
    }

    return value;
};


const getEmployeeName = (employee) => {
    const nestedUser =
        getValue(employee, "user", "User", "profile", "Profile") || {};

    const directName = getValue(
        employee,
        "displayName",
        "DisplayName",
        "name",
        "Name",
        "fullName",
        "FullName",
        "employeeName",
        "EmployeeName"
    );

    if (directName) {
        return String(directName).trim();
    }

    const nestedName = getValue(
        nestedUser,
        "displayName",
        "DisplayName",
        "name",
        "Name",
        "fullName",
        "FullName"
    );

    if (nestedName) {
        return String(nestedName).trim();
    }

    const firstName = getValue(
        employee,
        "firstName",
        "FirstName",
        "givenName",
        "GivenName"
    );

    const lastName = getValue(
        employee,
        "lastName",
        "LastName",
        "surname",
        "Surname",
        "familyName",
        "FamilyName"
    );

    const combinedName = [firstName, lastName]
        .filter(Boolean)
        .join(" ")
        .trim();

    if (combinedName) {
        return combinedName;
    }

    const nestedFirstName = getValue(
        nestedUser,
        "firstName",
        "FirstName",
        "givenName",
        "GivenName"
    );

    const nestedLastName = getValue(
        nestedUser,
        "lastName",
        "LastName",
        "surname",
        "Surname",
        "familyName",
        "FamilyName"
    );

    const nestedCombinedName = [nestedFirstName, nestedLastName]
        .filter(Boolean)
        .join(" ")
        .trim();

    return nestedCombinedName || "Unknown Employee";
};


const getEmployeeNumber = (employee) => {
    return (
        getValue(
            employee,
            "employeeId",
            "EmployeeId",
            "employeeID",
            "EmployeeID"
        ) || ""
    );
};

const getPayrollOffice = (location) => {
    const value = String(location || "").toLowerCase();
    if (value.includes("dubai")) return "dubai";
    if (value.includes("turbhe")) return "turbhe";
    return "other";
};


/* =========================================================
   NORMALIZE EMPLOYEE FROM EMPLOYEE SERVICE
========================================================= */

const normalizeEmployee = (employee, index) => {
    const internalId = getValue(
        employee,
        "id",
        "Id",
        "employeeInternalId",
        "EmployeeInternalId"
    );

    const employeeId = getEmployeeNumber(employee);

    return {
        id:
            internalId !== null &&
            internalId !== undefined
                ? internalId
                : employeeId || index + 1,

        employeeId:
            employeeId ||
            internalId ||
            "",

        name: getEmployeeName(employee),

        office: getPayrollOffice(getValue(employee, "location", "Location")),

        department:
            getValue(
                employee,
                "department",
                "Department"
            ) || "",

        designation:
            getValue(
                employee,
                "jobTitle",
                "JobTitle",
                "designation",
                "Designation"
            ) || "",

        email:
            getValue(
                employee,
                "mail",
                "Mail",
                "email",
                "Email"
            ) || "",

        raw: employee,
    };
};


/* =========================================================
   NORMALIZE TEMPLATE COMPONENT
========================================================= */

const normalizeTemplateComponent = (
    component,
    index
) => {
    const salaryComponent =
        getValue(
            component,
            "salaryComponent",
            "SalaryComponent"
        ) || {};

    const salaryComponentId =
        getValue(
            component,
            "salaryComponentId",
            "SalaryComponentId"
        ) ??
        getValue(
            salaryComponent,
            "salaryComponentId",
            "SalaryComponentId"
        );

    const componentName =
        getValue(
            component,
            "componentName",
            "ComponentName",
            "name",
            "Name"
        ) ||
        getValue(
            salaryComponent,
            "componentName",
            "ComponentName"
        ) ||
        "Salary Component";

    const componentCode =
        getValue(
            component,
            "componentCode",
            "ComponentCode"
        ) ||
        getValue(
            salaryComponent,
            "componentCode",
            "ComponentCode"
        ) ||
        "";

    const componentType =
        getValue(
            component,
            "componentType",
            "ComponentType"
        ) ||
        getValue(
            salaryComponent,
            "componentType",
            "ComponentType"
        ) ||
        "Earning";

    const calculationType =
        normalizeCalculationType(
            getValue(
                component,
                "calculationType",
                "CalculationType",
                "type",
                "Type"
            )
        );

    const calculationBasedOn =
        getValue(
            component,
            "calculationBasedOn",
            "CalculationBasedOn"
        );

    const value = Number(
        getValue(
            component,
            "value",
            "Value"
        ) || 0
    );

    const sequence = Number(
        getValue(
            component,
            "sequence",
            "Sequence"
        ) || index + 1
    );

    const isActive =
        getValue(
            component,
            "isActive",
            "IsActive"
        ) !== false;

    return {
        id:
            getValue(
                component,
                "payrollTemplateComponentId",
                "PayrollTemplateComponentId"
            ) ||
            salaryComponentId ||
            index + 1,

        payrollTemplateComponentId:
            getValue(
                component,
                "payrollTemplateComponentId",
                "PayrollTemplateComponentId"
            ),

        salaryComponentId,

        componentName,

        componentCode,

        componentType,

        calculationType,

        value,

        calculationBasedOn,

        sequence,

        isActive,
    };
};


/* =========================================================
   NORMALIZE PAYROLL TEMPLATE
========================================================= */

const normalizeTemplate = (
    template,
    index
) => {
    const components =
        getValue(
            template,
            "components",
            "Components"
        ) || [];

    const normalizedComponents =
        Array.isArray(components)
            ? components
                  .map(
                      normalizeTemplateComponent
                  )
                  .filter(
                      (component) =>
                          component.isActive
                  )
                  .sort(
                      (a, b) =>
                          a.sequence -
                          b.sequence
                  )
            : [];

    const templateId =
        getValue(
            template,
            "payrollTemplateId",
            "PayrollTemplateId",
            "id",
            "Id"
        );

    return {
        id:
            templateId !== null &&
            templateId !== undefined
                ? templateId
                : index + 1,

        templateName:
            getValue(
                template,
                "templateName",
                "TemplateName",
                "name",
                "Name"
            ) || "Unnamed Template",

        description:
            getValue(
                template,
                "description",
                "Description"
            ) || "",

        employeeType:
            getValue(
                template,
                "employeeType",
                "EmployeeType"
            ) || "Employee",

        payFrequency:
            getValue(
                template,
                "payFrequency",
                "PayFrequency"
            ) || "Monthly",

        currency:
            getValue(
                template,
                "currency",
                "Currency"
            ) || "INR",

        status:
            getValue(
                template,
                "status",
                "Status"
            ) || "Active",

        components:
            normalizedComponents,
    };
};


/* =========================================================
   NORMALIZE EMPLOYEE SALARY
========================================================= */

const normalizeAssignment = (
    assignment
) => {
    return {
        employeeSalaryId:
            getValue(
                assignment,
                "employeeSalaryId",
                "EmployeeSalaryId"
            ),

        employeeId:
            getValue(
                assignment,
                "employeeId",
                "EmployeeId"
            ),

        payrollTemplateId:
            getValue(
                assignment,
                "payrollTemplateId",
                "PayrollTemplateId"
            ),

        templateName:
            getValue(
                assignment,
                "templateName",
                "TemplateName"
            ) || "Unknown Template",

        currency: getValue(assignment, "currency", "Currency") || "",

        annualCtc: Number(
            getValue(
                assignment,
                "annualCtc",
                "AnnualCtc"
            ) || 0
        ),

        monthlyCtc: Number(
            getValue(
                assignment,
                "monthlyCtc",
                "MonthlyCtc"
            ) ||
                Number(
                    getValue(
                        assignment,
                        "annualCtc",
                        "AnnualCtc"
                    ) || 0
                ) /
                    12
        ),

        effectiveFrom:
            getValue(
                assignment,
                "effectiveFrom",
                "EffectiveFrom"
            ),

        status:
            getValue(
                assignment,
                "status",
                "Status"
            ) || "Active",
    };
};


/* =========================================================
   CALCULATE TEMPLATE
   IMPORTANT:
   This follows PayrollCalculationService.cs

   Percentage:
      Base = Monthly CTC
      OR previous component when CalculationBasedOn
      contains a component code.

   Fixed Amount:
      Value is monthly amount.

   Balance:
      Backend currently does not support Balance.
========================================================= */

const calculateTemplate = (
    template,
    annualCtc
) => {
    /*
     * IMPORTANT:
     * Keep the frontend calculation aligned with PayrollCalculationService.cs.
     * A percentage component may be based on Monthly CTC, Annual CTC,
     * ComponentCode, or ComponentName.
     *
     * Example for Annual CTC = 240000:
     * Basic Salary = 50% of Monthly CTC = 10000
     * HRA = 20% of Basic Salary = 2000
     * Special Allowance = 10% of Basic Salary = 1000
     */
    const monthlyCtc = Number(annualCtc || 0) / 12;
    const components = Array.isArray(template?.components)
        ? template.components
        : [];

    const calculated = [];
    let grossSalary = 0;
    let totalDeductions = 0;

    const normalizeBaseName = (value) =>
        String(value ?? "").trim().toLowerCase();

    const roundMoney = (value) =>
        Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

    for (const component of components) {
        let amount = 0;
        const calculationType = normalizeCalculationType(
            component.calculationType
        );

        if (calculationType === "Fixed Amount") {
            amount = Number(component.value) || 0;
        } else if (calculationType === "Percentage") {
            let baseAmount = monthlyCtc;
            const basedOn = normalizeBaseName(component.calculationBasedOn);

            // Annual CTC and Monthly CTC both resolve to monthly CTC.
            if (
                basedOn &&
                basedOn !== "monthly ctc" &&
                basedOn !== "annual ctc"
            ) {
                // IMPORTANT FIX:
                // The database stores values such as "Basic Salary" in
                // CalculationBasedOn, while ComponentCode is "BASIC_SALARY".
                // Match BOTH name and code so dependent components use the
                // correct previously calculated amount.
                const previous = calculated.find((item) => {
                    const componentCode = normalizeBaseName(item.componentCode);
                    const componentName = normalizeBaseName(item.componentName);
                    const salaryComponentId = normalizeBaseName(
                        item.salaryComponentId
                    );

                    return (
                        componentCode === basedOn ||
                        componentName === basedOn ||
                        salaryComponentId === basedOn
                    );
                });

                if (previous) {
                    baseAmount = previous.amount;
                }
            }

            amount = roundMoney(
                (baseAmount * Number(component.value || 0)) / 100
            );
        } else {
            // Formula / Balance / unsupported types currently match backend
            // behavior and produce zero.
            amount = 0;
        }

        amount = roundMoney(amount);

        const result = {
            ...component,
            amount,
        };

        calculated.push(result);

        if (
            String(component.componentType).trim().toLowerCase() ===
            "deduction"
        ) {
            totalDeductions += amount;
        } else {
            grossSalary += amount;
        }
    }

    grossSalary = roundMoney(grossSalary);
    totalDeductions = roundMoney(totalDeductions);

    const monthlyNetSalary = roundMoney(
        grossSalary - totalDeductions
    );

    return {
        components: calculated,
        earnings: calculated.filter(
            (component) =>
                String(component.componentType).trim().toLowerCase() !==
                "deduction"
        ),
        deductions: calculated.filter(
            (component) =>
                String(component.componentType).trim().toLowerCase() ===
                "deduction"
        ),
        monthlyCtc: roundMoney(monthlyCtc),
        monthlyGrossSalary: grossSalary,
        annualGrossSalary: roundMoney(grossSalary * 12),
        monthlyDeductions: totalDeductions,
        annualDeductions: roundMoney(totalDeductions * 12),
        monthlyNetSalary,
        annualNetSalary: roundMoney(monthlyNetSalary * 12),
    };
};


/* =========================================================
   COMPONENT
========================================================= */

function EmployeesPayroll() {
    const navigate = useNavigate();
    const location = useLocation();
    const { hasPermission } = useAuth();
    const [payrollCurrency, setPayrollCurrency] = usePayrollCurrency();

    const canView = hasPermission(location.pathname, "view");
    const canCreate = hasPermission(location.pathname, "create");
    const canEdit = hasPermission(location.pathname, "edit");
    const canDelete = hasPermission(location.pathname, "delete");
    const canExport = hasPermission(location.pathname, "export");

    /* =====================================================
       PAGE
    ===================================================== */

    const [pageMode, setPageMode] =
        useState("list");

    /* =====================================================
       EMPLOYEES
    ===================================================== */

    const [employees, setEmployees] =
        useState([]);

    const [employeesLoading, setEmployeesLoading] =
        useState(true);

    const [employeesError, setEmployeesError] =
        useState("");

    /* =====================================================
       PAYROLL TEMPLATES
    ===================================================== */

    const [salaryTemplates, setSalaryTemplates] =
        useState([]);

    const [templatesLoading, setTemplatesLoading] =
        useState(true);

    const [templatesError, setTemplatesError] =
        useState("");

    /* =====================================================
       ASSIGNMENTS
    ===================================================== */

    const [assignments, setAssignments] =
        useState([]);

    const [assignmentsLoading, setAssignmentsLoading] =
        useState(true);

    const [assignmentsError, setAssignmentsError] =
        useState("");

    /* =====================================================
       FORM
    ===================================================== */

    const [selectedEmployeeId, setSelectedEmployeeId] =
        useState("");

    const [selectedTemplateId, setSelectedTemplateId] =
        useState("");

    const [annualCtc, setAnnualCtc] =
        useState("");

    const [editingEmployeeSalaryId, setEditingEmployeeSalaryId] =
        useState(null);

    const [search, setSearch] =
        useState("");

    const [officeFilter, setOfficeFilter] =
        useState(() => payrollCurrency === "AED" ? "dubai" : "turbhe");

    const [viewAssignment, setViewAssignment] =
        useState(null);

    const [saving, setSaving] =
        useState(false);

    const [exporting, setExporting] =
        useState(false);

    const [pageNotice, setPageNotice] =
        useState(null);

    const [deleteConfirmation, setDeleteConfirmation] =
        useState(null);


    /* =========================================================
       LOAD EMPLOYEES
    ========================================================= */

    const loadEmployees = async () => {
        setEmployeesLoading(true);
        setEmployeesError("");

        try {
            const response =
                await axios.get(
                    EMPLOYEE_API
                );

            const data =
                response?.data;

            let employeeList = [];

            if (
                Array.isArray(data)
            ) {
                employeeList = data;
            } else if (
                Array.isArray(
                    data?.data
                )
            ) {
                employeeList =
                    data.data;
            } else if (
                Array.isArray(
                    data?.items
                )
            ) {
                employeeList =
                    data.items;
            } else if (
                Array.isArray(
                    data?.value
                )
            ) {
                employeeList =
                    data.value;
            }

            const normalized =
                employeeList.map(
                    normalizeEmployee
                );

            setEmployees(
                normalized
            );
        } catch (error) {
            console.error(
                "Employee API error:",
                error
            );

            setEmployees([]);

            setEmployeesError(
                error?.response
                    ?.data
                    ?.message ||
                    error?.message ||
                    "Unable to load employees."
            );
        } finally {
            setEmployeesLoading(
                false
            );
        }
    };


    /* =========================================================
       LOAD PAYROLL TEMPLATES
    ========================================================= */

    const loadTemplates = async () => {
        setTemplatesLoading(true);
        setTemplatesError("");

        try {
            // IMPORTANT: GET /PayrollTemplates returns only template
            // summary data and ComponentCount. The actual components
            // are returned by GET /PayrollTemplates/{id}.
            const response = await axios.get(
                PAYROLL_TEMPLATES_API
            );

            const data = response?.data;

            let templateList = [];

            if (Array.isArray(data)) {
                templateList = data;
            } else if (Array.isArray(data?.data)) {
                templateList = data.data;
            } else if (Array.isArray(data?.items)) {
                templateList = data.items;
            } else if (Array.isArray(data?.value)) {
                templateList = data.value;
            }

            const activeTemplates = templateList
                .map(normalizeTemplate)
                .filter(
                    (template) =>
                        String(template.status).toLowerCase() !==
                        "inactive"
                );

            if (activeTemplates.length === 0) {
                setSalaryTemplates([]);
                setTemplatesError(
                    "No active payroll templates found."
                );
                return;
            }

            // The list endpoint intentionally does not include Components.
            // Fetch the full template for every active template so Employee
            // Payroll can calculate and display the same structure as the
            // PayrollCalculationService.
            const detailedTemplates = await Promise.all(
                activeTemplates.map(async (template) => {
                    try {
                        const detailResponse = await axios.get(
                            `${PAYROLL_TEMPLATES_API}/${template.id}`
                        );

                        const detailData =
                            detailResponse?.data;

                        return normalizeTemplate(
                            detailData || template,
                            0
                        );
                    } catch (detailError) {
                        console.error(
                            `Unable to load payroll template ${template.id}:`,
                            detailError
                        );

                        // Keep the summary template in the dropdown even if
                        // one detail request fails. Its components will be
                        // empty rather than breaking the whole page.
                        return template;
                    }
                })
            );

            setSalaryTemplates(detailedTemplates);

            const templatesWithComponents =
                detailedTemplates.filter(
                    (template) =>
                        Array.isArray(template.components) &&
                        template.components.length > 0
                );

            if (templatesWithComponents.length === 0) {
                setTemplatesError(
                    "Payroll templates loaded, but no template components were returned. Check GET /api/PayrollTemplates/{id}."
                );
            }
        } catch (error) {
            console.error(
                "Payroll template API error:",
                error
            );

            setSalaryTemplates([]);

            setTemplatesError(
                error?.response?.data?.message ||
                    error?.message ||
                    "Unable to load payroll templates."
            );
        } finally {
            setTemplatesLoading(false);
        }
    };


    /* =========================================================
       LOAD EMPLOYEE SALARIES
    ========================================================= */

    const loadAssignments = async () => {
        setAssignmentsLoading(true);
        setAssignmentsError("");

        try {
            const response =
                await axios.get(
                    EMPLOYEE_SALARIES_API
                );

            const data =
                response?.data;

            const salaryList =
                Array.isArray(data)
                    ? data
                    : Array.isArray(
                          data?.data
                      )
                    ? data.data
                    : [];

            const normalized =
                salaryList.map(
                    normalizeAssignment
                );

            setAssignments(
                normalized
            );
        } catch (error) {
            console.error(
                "Employee salaries API error:",
                error
            );

            setAssignments([]);

            setAssignmentsError(
                error?.response
                    ?.data
                    ?.message ||
                    error?.message ||
                    "Unable to load employee salaries."
            );
        } finally {
            setAssignmentsLoading(
                false
            );
        }
    };


    /* =========================================================
       INITIAL LOAD
    ========================================================= */

    useEffect(() => {
        loadEmployees();
        loadTemplates();
        loadAssignments();
    }, []);


    /* =========================================================
       FILTER EMPLOYEES
    ========================================================= */

    const filteredEmployees =
        useMemo(() => {
            const value =
                String(search)
                    .trim()
                    .toLowerCase();

            return employees.filter(
                (employee) =>
                    (officeFilter === "all" || employee.office === officeFilter) &&
                    (!value || String(
                        employee.name
                    )
                        .toLowerCase()
                        .includes(value) ||
                    String(
                        employee.employeeId
                    )
                        .toLowerCase()
                        .includes(value) ||
                    String(
                        employee.department
                    )
                        .toLowerCase()
                        .includes(value))
            );
        }, [
            employees,
            search,
            officeFilter,
        ]);


    /* =========================================================
       FILTER ASSIGNMENTS
    ========================================================= */

    const filteredAssignments =
        useMemo(() => {
            const value =
                String(search)
                    .trim()
                    .toLowerCase();

            return assignments.filter(
                (assignment) => {
                    const employee =
                        employees.find(
                            (item) =>
                                String(item.id) ===
                                    String(assignment.employeeId) ||
                                String(item.employeeId) ===
                                    String(assignment.employeeId)
                        );

                    if (officeFilter !== "all" && employee?.office !== officeFilter) {
                        return false;
                    }

                    return !value || (
                        String(
                            employee?.name ||
                                ""
                        )
                            .toLowerCase()
                            .includes(
                                value
                            ) ||
                        String(
                            employee?.employeeId ||
                                assignment.employeeId ||
                                ""
                        )
                            .toLowerCase()
                            .includes(
                                value
                            ) ||
                        String(
                            assignment.templateName ||
                                ""
                        )
                            .toLowerCase()
                            .includes(
                                value
                            )
                    );
                }
            );
        }, [
            assignments,
            employees,
            search,
            officeFilter,
        ]);

    const handleExportAssignments = async () => {
        if (!canExport || filteredAssignments.length === 0 || exporting) return;

        setExporting(true);
        try {
            const rows = filteredAssignments.map((assignment) => {
                const employee = employees.find((item) =>
                    String(item.id) === String(assignment.employeeId) ||
                    String(item.employeeId) === String(assignment.employeeId)
                );

                return {
                    "Employee Name": employee?.name || "Unknown Employee",
                    "Employee ID": employee?.employeeId || assignment.employeeId || "",
                    Department: employee?.department || "",
                    Designation: employee?.designation || "",
                    Currency: getAssignmentCurrency(assignment, employee),
                    "Payslip Template": assignment.templateName || "",
                    "Annual CTC": Number(assignment.annualCtc) || 0,
                    "Monthly CTC": Number(assignment.monthlyCtc) || 0,
                    "Effective From": assignment.effectiveFrom || "",
                    Status: assignment.status || "Active",
                };
            });

            const XLSX = await loadXlsx();
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.json_to_sheet(rows);
            worksheet["!cols"] = [
                { wch: 26 }, { wch: 18 }, { wch: 22 }, { wch: 24 },
                { wch: 12 }, { wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 14 },
            ];
            XLSX.utils.book_append_sheet(workbook, worksheet, "Employee Payroll");
            XLSX.writeFile(
                workbook,
                `Employee_Payroll_${indiaDateKey()}.xlsx`
            );
            setPageNotice({
                severity: "success",
                message: `Exported ${rows.length} employee payroll record${rows.length === 1 ? "" : "s"}.`,
            });
        } catch (error) {
            console.error("Employee payroll export failed:", error);
            setPageNotice({
                severity: "error",
                message: "Unable to export employee payroll. Please try again.",
            });
        } finally {
            setExporting(false);
        }
    };


    /* =========================================================
       SELECTED EMPLOYEE
    ========================================================= */

    const selectedEmployee =
        employees.find(
            (employee) =>
                String(employee.id) ===
                    String(selectedEmployeeId) ||
                String(employee.employeeId) ===
                    String(selectedEmployeeId)
        );


    /* =========================================================
       SELECTED TEMPLATE
    ========================================================= */

    const selectedTemplate =
        salaryTemplates.find(
            (template) =>
                String(
                    template.id
                ) ===
                String(
                    selectedTemplateId
                )
        );

    const formCurrency = selectedTemplate?.currency ||
        (selectedEmployee?.office === "dubai" ? "AED" : "INR");
    const formatCurrency = (value, currency = formCurrency) =>
        formatMoney(value, currency);

    const getAssignmentCurrency = (assignment, employee) =>
        assignment.currency || salaryTemplates.find((template) =>
            String(template.id) === String(assignment.payrollTemplateId)
        )?.currency || (employee?.office === "dubai" ? "AED" : "INR");


    /* =========================================================
       CALCULATED SALARY
    ========================================================= */

    const calculatedSalary =
        useMemo(() => {
            if (
                !selectedTemplate ||
                Number(annualCtc) <= 0
            ) {
                return {
                    components: [],
                    earnings: [],
                    deductions: [],
                    monthlyCtc: 0,
                    monthlyGrossSalary: 0,
                    annualGrossSalary: 0,
                    monthlyDeductions: 0,
                    annualDeductions: 0,
                    monthlyNetSalary: 0,
                    annualNetSalary: 0,
                };
            }

            return calculateTemplate(
                selectedTemplate,
                Number(annualCtc)
            );
        }, [
            selectedTemplate,
            annualCtc,
        ]);


    /* =========================================================
       OPEN ASSIGN
    ========================================================= */

    const handleOpenAssign = () => {
        if (!canCreate) return;

        setPageMode("form");

        setSelectedEmployeeId(
            ""
        );

        setSelectedTemplateId(
            ""
        );

        setAnnualCtc("");

        setEditingEmployeeSalaryId(
            null
        );

        setSearch("");
    };


    /* =========================================================
       EDIT
    ========================================================= */

    const handleEdit = (
        assignment
    ) => {
        if (!canEdit) return;

        setEditingEmployeeSalaryId(
            assignment.employeeSalaryId
        );

        setSelectedEmployeeId(
            assignment.employeeId
        );

        setSelectedTemplateId(
            assignment.payrollTemplateId
        );

        setAnnualCtc(
            assignment.annualCtc
        );

        setSearch("");

        setPageMode("form");
    };


    /* =========================================================
       VIEW
    ========================================================= */

    const handleView = (
        assignment
    ) => {
        if (!canView) return;

        const employee =
            employees.find(
                (item) =>
                    String(item.id) ===
                        String(assignment.employeeId) ||
                    String(item.employeeId) ===
                        String(assignment.employeeId)
            );

        const template =
            salaryTemplates.find(
                (item) =>
                    String(
                        item.id
                    ) ===
                    String(
                        assignment.payrollTemplateId
                    )
            );

        const calculated =
            template && Number(assignment.annualCtc) > 0
                ? calculateTemplate(
                      template,
                      Number(assignment.annualCtc)
                  )
                : null;

        setViewAssignment({
            ...assignment,
            currency: getAssignmentCurrency(assignment, employee),
            employeeName:
                employee?.name ||
                "Unknown Employee",
            employeeDisplayId:
                employee?.employeeId ||
                assignment.employeeId,
            department:
                employee?.department ||
                "",
            designation:
                employee?.designation ||
                "",
            template:
                template || null,
            ...(calculated || {}),
        });
    };


    /* =========================================================
       SAVE
    ========================================================= */

    const handleSave = async () => {
        if (!selectedEmployee) {
            setPageNotice({ severity: "warning", message: "Please select an employee." });
            return;
        }

        if (!selectedTemplate) {
            setPageNotice({ severity: "warning", message: "Please select a payroll template." });
            return;
        }

        const employeeCurrency = employeePayrollCurrency(selectedEmployee.raw?.location ?? selectedEmployee.raw?.Location);
        if (!employeeCurrency) {
            setPageNotice({ severity: "warning", message: "Set this employee's office to Turbhe or Dubai before assigning payroll." });
            return;
        }
        if (String(selectedTemplate.currency).toUpperCase() !== employeeCurrency) {
            setPageNotice({ severity: "warning", message: `This employee needs a ${employeeCurrency} payroll template for their office.` });
            return;
        }

        const ctc =
            Number(annualCtc);

        if (
            !ctc ||
            ctc <= 0
        ) {
            setPageNotice({ severity: "warning", message: "Please enter a valid Annual CTC." });
            return;
        }

        setSaving(true);

        try {
            /*
             * IMPORTANT:
             *
             * Employee Payroll does NOT send
             * salary components.
             *
             * Components belong to the
             * Payroll Template.
             *
             * Employee Payroll only stores:
             * EmployeeId
             * PayrollTemplateId
             * AnnualCtc
             * EffectiveFrom
             */

            const payload = {
                employeeId:
                    Number(
                        selectedEmployee.id
                    ),

                payrollTemplateId:
                    Number(
                        selectedTemplate.id
                    ),

                annualCtc: ctc,

                effectiveFrom:
                    new Date().toISOString(),
            };

            if (
                editingEmployeeSalaryId
            ) {
                await axios.put(
                    `${EMPLOYEE_SALARIES_API}/${editingEmployeeSalaryId}`,
                    payload
                );

                setPageNotice({
                    severity: "success",
                    message: `Payroll updated successfully for ${selectedEmployee.name}.`,
                });
            } else {
                await axios.post(
                    EMPLOYEE_SALARIES_API,
                    payload
                );

                setPageNotice({
                    severity: "success",
                    message: `Payroll assigned successfully to ${selectedEmployee.name}.`,
                });
            }

            await loadAssignments();

            setPageMode("list");

            setSelectedEmployeeId(
                ""
            );

            setSelectedTemplateId(
                ""
            );

            setAnnualCtc("");

            setEditingEmployeeSalaryId(
                null
            );

            setSearch("");
        } catch (error) {
            console.error(
                "Save employee salary error:",
                error
            );

            const message =
                error?.response
                    ?.data
                    ?.message ||
                error?.response
                    ?.data ||
                error?.message ||
                "Unable to save employee salary.";

            setPageNotice({
                severity: "error",
                message: typeof message === "string" ? message : "Unable to save employee salary.",
            });
        } finally {
            setSaving(false);
        }
    };

const handleDelete = (assignment) => {
    if (!canDelete) return;

    const employeeSalaryId =
        assignment.employeeSalaryId ??
        assignment.EmployeeSalaryId;

    if (!employeeSalaryId) {
        console.error("Employee Salary ID not found:", assignment);
        setPageNotice({ severity: "error", message: "Employee salary assignment ID was not found." });
        return;
    }

    setDeleteConfirmation(assignment);
};

const confirmDelete = async () => {
    if (!deleteConfirmation || !canDelete) return;

    const assignment = deleteConfirmation;
    const employeeSalaryId = assignment.employeeSalaryId ?? assignment.EmployeeSalaryId;
    setDeleteConfirmation(null);

    try {
        await axios.delete(
            `${EMPLOYEE_SALARIES_API}/${employeeSalaryId}`
        );

        // Remove the deleted assignment from the table
        setAssignments((prev) =>
            prev.filter(
                (item) => String(item.employeeSalaryId ?? item.EmployeeSalaryId) !== String(employeeSalaryId)
            )
        );

        setPageNotice({ severity: "success", message: "Employee payroll assignment deleted." });
    } catch (error) {
        console.error("Error deleting employee payroll:", error);

        setPageNotice({
            severity: "error",
            message: error.response?.data?.message || "Failed to delete employee payroll.",
        });
    }
};
    /* =========================================================
       BACK
    ========================================================= */

    const handleBackToList =
        () => {
            setPageMode("list");

            setSelectedEmployeeId(
                ""
            );

            setSelectedTemplateId(
                ""
            );

            setAnnualCtc("");

            setEditingEmployeeSalaryId(
                null
            );

            setSearch("");
        };


    /* =========================================================
       FORM PAGE
    ========================================================= */

    if (
        pageMode ===
        "form"
    ) {
        return (
            <Box className="epr-employees-payroll-page">

                {/* HEADER */}

                <Box className="epr-employees-payroll-header">

                    <Box className="epr-employees-payroll-title-wrapper">

                        <IconButton
                            className="epr-employees-payroll-back"
                            aria-label="Back to Employees Payroll"
                            onClick={
                                handleBackToList
                            }
                        >
                            <ArrowBackIcon />
                        </IconButton>

                        <Box>

                            <Typography className="epr-employees-payroll-title">
                                {editingEmployeeSalaryId
                                    ? "Edit Employee Payroll"
                                    : "Assign Employee Payroll"}
                            </Typography>

                            <Typography className="epr-employees-payroll-subtitle">
                                Select an employee, choose a payroll template and enter Annual CTC.
                            </Typography>

                        </Box>

                    </Box>


                    <Button
                        variant="contained"
                        startIcon={
                            saving ? (
                                <CircularProgress
                                    size={18}
                                    color="inherit"
                                />
                            ) : (
                                <SaveOutlinedIcon />
                            )
                        }
                        className="epr-employees-payroll-save-button"
                        onClick={
                            handleSave
                        }
                        disabled={
                            saving
                        }
                    >
                        {saving
                            ? "Saving..."
                            : editingEmployeeSalaryId
                            ? "Update Payroll"
                            : "Save Payroll"}
                    </Button>

                </Box>


                {/* EMPLOYEE + TEMPLATE */}

                <Card className="epr-employees-payroll-card">

                    <CardContent>

                        <Box className="epr-section-heading">

                            <Box className="epr-section-heading-icon">
                                <SearchIcon />
                            </Box>

                            <Box>

                                <Typography className="epr-section-title">
                                    Assign Payroll
                                </Typography>

                                <Typography className="epr-section-description">
                                    Select an employee, choose a payslip template and enter their Annual CTC.
                                </Typography>

                            </Box>

                        </Box>


                        <Box className="epr-employee-selection-grid">

                            {/* SEARCH EMPLOYEE */}

                            <TextField
                                fullWidth
                                placeholder="Search by name, ID or department"
                                aria-label="Search employees by name, ID, or department"
                                value={search}
                                onChange={(
                                    event
                                ) =>
                                    setSearch(
                                        event
                                            .target
                                            .value
                                    )
                                }
                            />


                            {/* EMPLOYEE */}

                            <FormControl
                                fullWidth
                            >

                                <InputLabel>
                                    Employee
                                </InputLabel>

                                <Select
                                    value={
                                        selectedEmployeeId
                                    }
                                    label="Employee"
                                    onChange={(
                                        event
                                    ) =>
                                        setSelectedEmployeeId(
                                            event
                                                .target
                                                .value
                                        )
                                    }
                                >

                                    <MenuItem value="">
                                        Select Employee
                                    </MenuItem>

                                    {employeesLoading && (
                                        <MenuItem disabled>
                                            Loading employees...
                                        </MenuItem>
                                    )}

                                    {!employeesLoading &&
                                        filteredEmployees.map(
                                            (
                                                employee
                                            ) => (
                                                <MenuItem
                                                    key={
                                                        employee.id
                                                    }
                                                    value={
                                                        employee.id
                                                    }
                                                >
                                                    {
                                                        employee.name
                                                    }{" "}
                                                    -{" "}
                                                    {
                                                        employee.employeeId
                                                    }
                                                </MenuItem>
                                            )
                                        )}

                                </Select>

                            </FormControl>


                            {/* TEMPLATE */}

                            <FormControl
                                fullWidth
                            >

                                <InputLabel>
                                    Payslip Template
                                </InputLabel>

                                <Select
                                    value={
                                        selectedTemplateId
                                    }
                                    label="Payslip Template"
                                    onChange={(
                                        event
                                    ) =>
                                        setSelectedTemplateId(
                                            event
                                                .target
                                                .value
                                        )
                                    }
                                >

                                    <MenuItem value="">
                                        Select Payslip Template
                                    </MenuItem>

                                    {templatesLoading && (
                                        <MenuItem disabled>
                                            Loading templates...
                                        </MenuItem>
                                    )}

                                    {!templatesLoading &&
                                        salaryTemplates.map(
                                            (
                                                template
                                            ) => (
                                                <MenuItem
                                                    key={
                                                        template.id
                                                    }
                                                    value={
                                                        template.id
                                                    }
                                                >
                                                    {
                                                        template.templateName
                                                    } ({template.currency})
                                                </MenuItem>
                                            )
                                        )}

                                </Select>

                            </FormControl>


                            {/* ANNUAL CTC */}

                            <TextField
                                className="epr-annual-ctc-field"
                                fullWidth
                                type="number"
                                label={`Annual CTC (${formCurrency})`}
                                placeholder="e.g. 240000"
                                value={
                                    annualCtc
                                }
                                onChange={(
                                    event
                                ) =>
                                    setAnnualCtc(
                                        event
                                            .target
                                            .value
                                    )
                                }
                                slotProps={{ htmlInput: {
                                    min: 0,
                                } }}
                                helperText="The selected template will calculate earnings and deductions automatically."
                            />

                        </Box>


                        {employeesError && (
                            <Typography
                                sx={{
                                    mt: 2,
                                    color: "error.main",
                                }}
                            >
                                {employeesError}
                            </Typography>
                        )}


                        {templatesError && (
                            <Typography
                                sx={{
                                    mt: 1,
                                    color: "error.main",
                                }}
                            >
                                {templatesError}
                            </Typography>
                        )}

                        {selectedTemplate &&
                            !templatesLoading &&
                            selectedTemplate.components.length === 0 && (
                                <Typography
                                    sx={{
                                        mt: 1,
                                        color: "warning.main",
                                    }}
                                >
                                    This template has no active salary components loaded.
                                    Please verify the template detail endpoint.
                                </Typography>
                            )}


                        {/* EMPLOYEE DETAILS */}

                        {selectedEmployee && (
                            <Box className="epr-employee-details">

                                <Box className="epr-employee-avatar">
                                    {selectedEmployee.name
                                        .charAt(
                                            0
                                        )
                                        .toUpperCase()}
                                </Box>

                                <Box>

                                    <Typography className="epr-employee-name">
                                        {
                                            selectedEmployee.name
                                        }
                                    </Typography>

                                    <Typography className="epr-employee-meta">
                                        Employee ID:{" "}
                                        {
                                            selectedEmployee.employeeId
                                        }
                                    </Typography>

                                    <Typography className="epr-employee-meta">
                                        {
                                            selectedEmployee.department
                                        }{" "}
                                        •{" "}
                                        {
                                            selectedEmployee.designation
                                        }
                                    </Typography>

                                </Box>

                            </Box>
                        )}

                    </CardContent>

                </Card>


                {/* CALCULATED PAYROLL */}

                {selectedTemplate &&
                    Number(
                        annualCtc
                    ) > 0 && (

                        <Box className="epr-payroll-content-grid">

                            <Box>

                                {/* TEMPLATE */}

                                <Card className="epr-employees-payroll-card">

                                    <CardContent>

                                        <Box className="epr-section-heading">

                                            <Box className="epr-section-heading-icon epr-green">
                                                <AccountBalanceWalletOutlinedIcon />
                                            </Box>

                                            <Box>

                                                <Typography className="epr-section-title">
                                                    {
                                                        selectedTemplate.templateName
                                                    }
                                                </Typography>

                                                <Typography className="epr-section-description">
                                                    Salary structure imported from the selected payslip template.
                                                </Typography>

                                            </Box>

                                        </Box>


                                        <Box className="epr-template-info-bar">

                                            <Box>

                                                <Typography className="epr-template-info-label">
                                                    Annual CTC
                                                </Typography>

                                                <Typography className="epr-template-info-value">
                                                    {formatCurrency(
                                                        annualCtc
                                                    )}
                                                </Typography>

                                            </Box>


                                            <Box>

                                                <Typography className="epr-template-info-label">
                                                    Monthly CTC
                                                </Typography>

                                                <Typography className="epr-template-info-value">
                                                    {formatCurrency(
                                                        calculatedSalary.monthlyCtc
                                                    )}
                                                </Typography>

                                            </Box>

                                        </Box>

                                    </CardContent>

                                </Card>


                                {/* EARNINGS */}

                                <Card className="epr-employees-payroll-card">

                                    <CardContent>

                                        <Box className="epr-section-heading">

                                            <Box className="epr-section-heading-icon epr-green">
                                                <AccountBalanceWalletOutlinedIcon />
                                            </Box>

                                            <Box>

                                                <Typography className="epr-section-title">
                                                    Earnings
                                                </Typography>

                                                <Typography className="epr-section-description">
                                                    Imported automatically from the selected payslip template.
                                                </Typography>

                                            </Box>

                                        </Box>


                                        <Box className="epr-earnings-header">

                                            <Typography>
                                                Component
                                            </Typography>

                                            <Typography>
                                                Calculation
                                            </Typography>

                                            <Typography>
                                                Template Value
                                            </Typography>

                                            <Typography>
                                                Monthly Amount
                                            </Typography>

                                        </Box>


                                        <Box className="epr-earnings-list">

                                            {calculatedSalary.earnings.map(
                                                (
                                                    earning
                                                ) => (
                                                    <Box
                                                        className="epr-earning-row"
                                                        key={
                                                            earning.id
                                                        }
                                                    >

                                                        <Box>

                                                            <Typography className="epr-component-name">
                                                                {
                                                                    earning.componentName
                                                                }
                                                            </Typography>

                                                            {earning.calculationBasedOn && (
                                                                <Typography
                                                                    sx={{
                                                                        fontSize:
                                                                            "12px",
                                                                        color:
                                                                            "#718096",
                                                                    }}
                                                                >
                                                                    Based on:{" "}
                                                                    {
                                                                        earning.calculationBasedOn
                                                                    }
                                                                </Typography>
                                                            )}

                                                        </Box>


                                                        <MuiText className="epr-calculation-badge" component="span" variant="inherit">
                                                            {
                                                                earning.calculationType
                                                            }
                                                        </MuiText>


                                                        <Typography className="epr-template-value">

                                                            {earning.calculationType ===
                                                            "Percentage"
                                                                ? `${earning.value}%`
                                                                : formatCurrency(
                                                                      earning.value
                                                                  )}

                                                        </Typography>


                                                        <Typography className="epr-calculated-value">

                                                            {formatCurrency(
                                                                earning.amount
                                                            )}

                                                        </Typography>

                                                    </Box>
                                                )
                                            )}

                                            {calculatedSalary.earnings.length ===
                                                0 && (
                                                <Box className="epr-empty-deduction-state">
                                                    No earnings configured in this template.
                                                </Box>
                                            )}

                                        </Box>

                                    </CardContent>

                                </Card>


                                {/* DEDUCTIONS */}

                                <Card className="epr-employees-payroll-card">

                                    <CardContent>

                                        <Box className="epr-section-heading">

                                            <Box className="epr-section-heading-icon epr-deduction">
                                                %
                                            </Box>

                                            <Box>

                                                <Typography className="epr-section-title">
                                                    Deductions
                                                </Typography>

                                                <Typography className="epr-section-description">
                                                    Imported automatically from the selected payslip template.
                                                </Typography>

                                            </Box>

                                        </Box>


                                        <Box className="epr-earnings-header">

                                            <Typography>
                                                Component
                                            </Typography>

                                            <Typography>
                                                Calculation
                                            </Typography>

                                            <Typography>
                                                Template Value
                                            </Typography>

                                            <Typography>
                                                Monthly Deduction
                                            </Typography>

                                        </Box>


                                        <Box className="epr-earnings-list">

                                            {calculatedSalary.deductions.length ===
                                            0 ? (
                                                <Box className="epr-empty-deduction-state">
                                                    No deductions configured in this template.
                                                </Box>
                                            ) : (
                                                calculatedSalary.deductions.map(
                                                    (
                                                        deduction
                                                    ) => (
                                                        <Box
                                                            className="epr-earning-row"
                                                            key={
                                                                deduction.id
                                                            }
                                                        >

                                                            <Box>

                                                                <Typography className="epr-component-name">
                                                                    {
                                                                        deduction.componentName
                                                                    }
                                                                </Typography>

                                                                {deduction.calculationBasedOn && (
                                                                    <Typography
                                                                        sx={{
                                                                            fontSize:
                                                                                "12px",
                                                                            color:
                                                                                "#718096",
                                                                        }}
                                                                    >
                                                                        Based on:{" "}
                                                                        {
                                                                            deduction.calculationBasedOn
                                                                        }
                                                                    </Typography>
                                                                )}

                                                            </Box>


                                                            <MuiText className="epr-calculation-badge epr-deduction-badge" component="span" variant="inherit">
                                                                {
                                                                    deduction.calculationType
                                                                }
                                                            </MuiText>


                                                            <Typography className="epr-template-value">

                                                                {deduction.calculationType ===
                                                                "Percentage"
                                                                    ? `${deduction.value}%`
                                                                    : formatCurrency(
                                                                          deduction.value
                                                                      )}

                                                            </Typography>


                                                            <Typography className="epr-calculated-value epr-deduction-value">

                                                                {formatCurrency(
                                                                    deduction.amount
                                                                )}

                                                            </Typography>

                                                        </Box>
                                                    )
                                                )
                                            )}

                                        </Box>

                                    </CardContent>

                                </Card>

                            </Box>


                            {/* SUMMARY */}

                            <Card className="epr-employees-payroll-card epr-salary-summary-card">

                                <CardContent>

                                    <Typography className="epr-summary-title">
                                        Salary Summary
                                    </Typography>

                                    <Typography className="epr-summary-description">
                                        Calculated automatically from the selected template.
                                    </Typography>


                                    <Box className="epr-summary-items">

                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Annual CTC
                                            </Typography>

                                            <Typography className="epr-summary-value">
                                                {formatCurrency(
                                                    annualCtc
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Monthly CTC
                                            </Typography>

                                            <Typography className="epr-summary-value">
                                                {formatCurrency(
                                                    calculatedSalary.monthlyCtc
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Monthly Gross Salary
                                            </Typography>

                                            <Typography className="epr-summary-value">
                                                {formatCurrency(
                                                    calculatedSalary.monthlyGrossSalary
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Annual Gross Salary
                                            </Typography>

                                            <Typography className="epr-summary-value">
                                                {formatCurrency(
                                                    calculatedSalary.annualGrossSalary
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-divider" />


                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Monthly Deductions
                                            </Typography>

                                            <Typography className="epr-summary-value epr-deduction-summary">
                                                -
                                                {formatCurrency(
                                                    calculatedSalary.monthlyDeductions
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-item">

                                            <Typography>
                                                Annual Deductions
                                            </Typography>

                                            <Typography className="epr-summary-value epr-deduction-summary">
                                                -
                                                {formatCurrency(
                                                    calculatedSalary.annualDeductions
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-divider" />


                                        <Box className="epr-summary-item">

                                            <Typography className="epr-summary-total-label">
                                                Monthly Net Salary
                                            </Typography>

                                            <Typography className="epr-summary-total">
                                                {formatCurrency(
                                                    calculatedSalary.monthlyNetSalary
                                                )}
                                            </Typography>

                                        </Box>


                                        <Box className="epr-summary-item">

                                            <Typography className="epr-summary-total-label">
                                                Annual Net Salary
                                            </Typography>

                                            <Typography className="epr-summary-total">
                                                {formatCurrency(
                                                    calculatedSalary.annualNetSalary
                                                )}
                                            </Typography>

                                        </Box>

                                    </Box>


                                    <Box className="epr-deduction-note">

                                        <Typography className="epr-deduction-note-title">
                                            Template Controlled
                                        </Typography>

                                        <Typography>
                                            Earnings and deductions are imported from the selected payroll template. Employee Payroll only stores the employee, template and Annual CTC.
                                        </Typography>

                                    </Box>

                                </CardContent>

                            </Card>

                        </Box>
                    )}

                <Snackbar
                    open={Boolean(pageNotice)}
                    autoHideDuration={5000}
                    onClose={(_, reason) => {
                        if (reason !== "clickaway") setPageNotice(null);
                    }}
                    anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                >
                    <Alert
                        severity={pageNotice?.severity || "info"}
                        variant="filled"
                        onClose={() => setPageNotice(null)}
                    >
                        {pageNotice?.message}
                    </Alert>
                </Snackbar>

            </Box>
        );
    }


    /* =========================================================
       LIST PAGE
    ========================================================= */

    return (
        <Box className="epr-employees-payroll-page">

            {/* HEADER */}

            <Box className="epr-employees-payroll-header">

                <Box className="epr-employees-payroll-title-wrapper">

                    <IconButton
                        className="epr-employees-payroll-back"
                        aria-label="Back to Payroll Management"
                        onClick={() =>
                            navigate(
                                "/payroll"
                            )
                        }
                    >
                        <ArrowBackIcon />
                    </IconButton>

                    <Box>

                        <Typography className="epr-employees-payroll-title">
                            Employees Payroll
                        </Typography>

                        <Typography className="epr-employees-payroll-subtitle">
                            Assign and manage salary structures for employees.
                        </Typography>

                    </Box>

                </Box>


                <Box className="epr-employees-payroll-header-actions">
                    {canExport && (
                        <Button
                            variant="outlined"
                            className="epr-employees-payroll-export-button"
                            startIcon={<FileDownloadOutlinedIcon />}
                            onClick={handleExportAssignments}
                            disabled={assignmentsLoading || filteredAssignments.length === 0 || exporting}
                        >
                            {exporting ? "Exporting..." : "Export Excel"}
                        </Button>
                    )}

                    {canCreate && (
                        <Button
                            variant="contained"
                            className="epr-employees-payroll-assign-button"
                            onClick={handleOpenAssign}
                        >
                            Assign Salary
                        </Button>
                    )}
                </Box>

            </Box>


            {/* LIST */}

            <Card className="epr-employees-payroll-card epr-employees-payroll-list-card">

                <CardContent>

                    <Box className="epr-employees-payroll-list-toolbar">

                        <FormControl size="small" className="epr-office-filter">
                            <InputLabel id="epr-office-filter-label">Office</InputLabel>
                            <Select
                                labelId="epr-office-filter-label"
                                id="epr-office-filter"
                                value={officeFilter}
                                label="Office"
                                onChange={(event) => {
                                    const office = event.target.value;
                                    setOfficeFilter(office);
                                    if (office === "dubai") setPayrollCurrency("AED");
                                    if (office === "turbhe") setPayrollCurrency("INR");
                                }}
                            >
                                <MenuItem value="all">All offices</MenuItem>
                                <MenuItem value="turbhe">Amnikon Turbhe</MenuItem>
                                <MenuItem value="dubai">Amnikon Dubai</MenuItem>
                                <MenuItem value="other">Unassigned / other</MenuItem>
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            size="small"
                            value={search}
                            onChange={(
                                event
                            ) =>
                                setSearch(
                                    event
                                        .target
                                        .value
                                )
                            }
                            placeholder="Search employee..."
                            inputProps={{ "aria-label": "Search employee payroll assignments" }}
                            slotProps={{ input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon className="epr-table-search-icon" />
                                    </InputAdornment>
                                ),
                            } }}
                        />


                    </Box>


                    {assignmentsError && (
                        <Typography
                            sx={{
                                color: "error.main",
                                mb: 2,
                            }}
                        >
                            {assignmentsError}
                        </Typography>
                    )}


                    {/* TABLE */}

                    <Box className="epr-assigned-payroll-table-wrapper">

                        <MuiTableMigration className="epr-assigned-payroll-table">

                            <MuiTableHeadMigration>

                                <MuiTableRowMigration>

                                    <MuiTableCellMigration>
                                        Employee
                                    </MuiTableCellMigration>

                                    <MuiTableCellMigration>
                                        Employee ID
                                    </MuiTableCellMigration>

                                    <MuiTableCellMigration>
                                        Payslip
                                    </MuiTableCellMigration>

                                    <MuiTableCellMigration>
                                        Annual CTC
                                    </MuiTableCellMigration>

                                    <MuiTableCellMigration>
                                        Actions
                                    </MuiTableCellMigration>

                                </MuiTableRowMigration>

                            </MuiTableHeadMigration>


                            <MuiTableBodyMigration>

                                {assignmentsLoading ? (

                                    <MuiTableRowMigration>

                                        <MuiTableCellMigration
                                            colSpan="5"
                                            className="epr-empty-table-state"
                                        >
                                            <CircularProgress
                                                size={28}
                                            />

                                            <Typography
                                                sx={{
                                                    mt: 1,
                                                }}
                                            >
                                                Loading employee payroll...
                                            </Typography>

                                        </MuiTableCellMigration>

                                    </MuiTableRowMigration>

                                ) : filteredAssignments.length ===
                                  0 ? (

                                    <MuiTableRowMigration>

                                        <MuiTableCellMigration
                                            colSpan="5"
                                            className="epr-empty-table-state"
                                        >

                                            <Typography>
                                                No payroll assignments found.
                                            </Typography>

                                            <Typography className="epr-empty-table-helper">
                                                Click "Assign Salary" to assign a payroll template to an employee.
                                            </Typography>

                                        </MuiTableCellMigration>

                                    </MuiTableRowMigration>

                                ) : (

                                    filteredAssignments.map(
                                        (
                                            assignment
                                        ) => {

                                            const employee =
                                                employees.find(
                                                    (
                                                        item
                                                    ) =>
                                                        String(
                                                            item.id
                                                        ) ===
                                                        String(
                                                            assignment.employeeId
                                                        ) ||
                                                        String(item.employeeId) ===
                                                        String(assignment.employeeId)
                                                );

                                            return (
                                                <MuiTableRowMigration
                                                    key={
                                                        assignment.employeeSalaryId
                                                    }
                                                >

                                                    {/* EMPLOYEE */}

                                                    <MuiTableCellMigration>

                                                        <Box className="epr-table-employee">

                                                            <Box className="epr-table-avatar">

                                                                {String(
                                                                    employee?.name ||
                                                                        "E"
                                                                )
                                                                    .charAt(
                                                                        0
                                                                    )
                                                                    .toUpperCase()}

                                                            </Box>


                                                            <Box>

                                                                <Typography className="epr-table-employee-name">
                                                                    {
                                                                        employee?.name ||
                                                                        "Unknown Employee"
                                                                    }
                                                                </Typography>

                                                                <Typography className="epr-table-employee-meta">
                                                                    {
                                                                        employee?.designation ||
                                                                        ""
                                                                    }
                                                                </Typography>

                                                            </Box>

                                                        </Box>

                                                    </MuiTableCellMigration>


                                                    {/* EMPLOYEE ID */}

                                                    <MuiTableCellMigration>

                                                        <Typography className="epr-table-id">
                                                            {
                                                                employee?.employeeId ||
                                                                assignment.employeeId
                                                            }
                                                        </Typography>

                                                    </MuiTableCellMigration>


                                                    {/* TEMPLATE */}

                                                    <MuiTableCellMigration>

                                                        <MuiText className="epr-template-badge" component="span" variant="inherit">
                                                            {
                                                                assignment.templateName
                                                            }
                                                        </MuiText>

                                                    </MuiTableCellMigration>


                                                    {/* CTC */}

                                                    <MuiTableCellMigration>

                                                        <Typography className="epr-table-ctc">
                                                            {formatCurrency(
                                                                assignment.annualCtc,
                                                                getAssignmentCurrency(assignment, employee)
                                                            )}
                                                        </Typography>

                                                    </MuiTableCellMigration>


                                                    {/* ACTIONS */}

                                                    <MuiTableCellMigration>

                                                        <Box className="epr-table-actions">

                                                            {canView && (

                                                                <Button

                                                                    className="epr-table-action-button epr-view-button"

                                                                    onClick={() => handleView(assignment)}

                                                                >

                                                                    View

                                                                </Button>

                                                            )}


                                                            {canEdit && (

                                                                <Button

                                                                    className="epr-table-action-button epr-edit-button"

                                                                    onClick={() => handleEdit(assignment)}

                                                                >

                                                                    Edit

                                                                </Button>

                                                            )}


                                                            {canDelete && (

                                                                <Button

                                                                    className="epr-table-action-button epr-delete-button"

                                                                    onClick={() => handleDelete(assignment)}

                                                                >

                                                                    Delete

                                                                </Button>

                                                            )}
                                                        </Box>

                                                    </MuiTableCellMigration>

                                                </MuiTableRowMigration>
                                            );
                                        }
                                    )
                                )}

                            </MuiTableBodyMigration>

                        </MuiTableMigration>

                    </Box>

                </CardContent>

            </Card>


            {/* =====================================================
                VIEW DIALOG
            ===================================================== */}

            <Dialog className="epr-details-dialog spark-dialog-sized spark-dialog--details"
                open={
                    Boolean(
                        viewAssignment
                    )
                }
                onClose={() =>
                    setViewAssignment(
                        null
                    )
                }
                fullWidth
                maxWidth="md"
            >

                <DialogTitle className="epr-view-dialog-title">
                    Employee Payroll Details
                </DialogTitle>


                <DialogContent>

                    {viewAssignment && (
                        <Box>

                            {/* EMPLOYEE */}

                            <Box className="epr-view-employee-header">

                                <Box className="epr-view-avatar">
                                    {viewAssignment.employeeName
                                        .charAt(
                                            0
                                        )
                                        .toUpperCase()}
                                </Box>

                                <Box>

                                    <Typography className="epr-view-employee-name">
                                        {
                                            viewAssignment.employeeName
                                        }
                                    </Typography>

                                    <Typography className="epr-view-employee-meta">
                                        Employee ID:{" "}
                                        {
                                            viewAssignment.employeeDisplayId
                                        }
                                    </Typography>

                                    <Typography className="epr-view-employee-meta">
                                        {
                                            viewAssignment.department
                                        }{" "}
                                        •{" "}
                                        {
                                            viewAssignment.designation
                                        }
                                    </Typography>

                                </Box>

                            </Box>


                            {/* SUMMARY */}

                            <Box className="epr-view-summary-grid">

                                <Box className="epr-view-summary-box">

                                    <Typography>
                                        Payslip Template
                                    </Typography>

                                    <MuiText component="strong" variant="inherit">
                                        {
                                            viewAssignment.templateName
                                        }
                                    </MuiText>

                                </Box>


                                <Box className="epr-view-summary-box">

                                    <Typography>
                                        Annual CTC
                                    </Typography>

                                    <MuiText component="strong" variant="inherit">
                                        {formatCurrency(
                                            viewAssignment.annualCtc,
                                            viewAssignment.currency
                                        )}
                                    </MuiText>

                                </Box>


                                <Box className="epr-view-summary-box">

                                    <Typography>
                                        Monthly Gross
                                    </Typography>

                                    <MuiText component="strong" variant="inherit">
                                        {formatCurrency(
                                            viewAssignment.monthlyGrossSalary,
                                            viewAssignment.currency
                                        )}
                                    </MuiText>

                                </Box>


                                <Box className="epr-view-summary-box">

                                    <Typography>
                                        Monthly Net
                                    </Typography>

                                    <MuiText component="strong" variant="inherit">
                                        {formatCurrency(
                                            viewAssignment.monthlyNetSalary,
                                            viewAssignment.currency
                                        )}
                                    </MuiText>

                                </Box>

                            </Box>


                            {/* EARNINGS */}

                            <Typography className="epr-view-section-title">
                                Earnings
                            </Typography>


                            <Box className="epr-view-component-list">

                                {(
                                    viewAssignment.earnings ||
                                    []
                                ).map(
                                    (
                                        earning
                                    ) => (
                                        <Box
                                            className="epr-view-component-row"
                                            key={
                                                earning.id
                                            }
                                        >

                                            <Typography>
                                                {
                                                    earning.componentName
                                                }
                                            </Typography>

                                            <Typography>
                                                {earning.calculationType ===
                                                "Percentage"
                                                    ? `${earning.value}%`
                                                    : formatCurrency(
                                                          earning.value,
                                                          viewAssignment.currency
                                                      )}
                                            </Typography>

                                            <MuiText component="strong" variant="inherit">
                                                {formatCurrency(
                                                    earning.amount,
                                                    viewAssignment.currency
                                                )}
                                            </MuiText>

                                        </Box>
                                    )
                                )}

                            </Box>


                            {/* DEDUCTIONS */}

                            <Typography className="epr-view-section-title">
                                Deductions
                            </Typography>


                            <Box className="epr-view-component-list">

                                {(
                                    viewAssignment.deductions ||
                                    []
                                ).length ===
                                0 ? (

                                    <Typography className="epr-view-empty">
                                        No deductions.
                                    </Typography>

                                ) : (

                                    viewAssignment.deductions.map(
                                        (
                                            deduction
                                        ) => (
                                            <Box
                                                className="epr-view-component-row epr-deduction-view-row"
                                                key={
                                                    deduction.id
                                                }
                                            >

                                                <Typography>
                                                    {
                                                        deduction.componentName
                                                    }
                                                </Typography>

                                                <Typography>
                                                    {deduction.calculationType ===
                                                    "Percentage"
                                                        ? `${deduction.value}%`
                                                        : formatCurrency(
                                                              deduction.value,
                                                              viewAssignment.currency
                                                          )}
                                                </Typography>

                                                <MuiText component="strong" variant="inherit">
                                                    -
                                                    {formatCurrency(
                                                        deduction.amount,
                                                        viewAssignment.currency
                                                    )}
                                                </MuiText>

                                            </Box>
                                        )
                                    )
                                )}

                            </Box>

                        </Box>
                    )}

                </DialogContent>


                <DialogActions className="epr-view-dialog-actions">

                    <Button
                        onClick={() =>
                            setViewAssignment(
                                null
                            )
                        }
                    >
                        Close
                    </Button>


                    {viewAssignment && (
                        <Button
                            variant="contained"
                            onClick={() => {

                                handleEdit(
                                    viewAssignment
                                );

                                setViewAssignment(
                                    null
                                );

                            }}
                        >
                            Edit Payroll
                        </Button>
                    )}

                </DialogActions>

            </Dialog>

            <Dialog className="spark-dialog-sized spark-dialog--confirmation"
                open={Boolean(deleteConfirmation)}
                onClose={() => setDeleteConfirmation(null)}
                maxWidth="xs"
                fullWidth
                aria-labelledby="epr-delete-confirm-title"
                slotProps={{
                  paper: {
                    className: "epr-delete-confirm-dialog"
                  }
                }}
            >
                <DialogTitle id="epr-delete-confirm-title">
                    Delete payroll assignment?
                </DialogTitle>
                <DialogContent>
                    <Typography>
                        This will remove the assigned payroll template and salary setup for this employee.
                    </Typography>
                </DialogContent>
                <DialogActions className="epr-delete-confirm-actions">
                    <Button variant="outlined" onClick={() => setDeleteConfirmation(null)}>
                        Cancel
                    </Button>
                    <Button color="error" variant="contained" onClick={confirmDelete}>
                        Delete assignment
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={Boolean(pageNotice)}
                autoHideDuration={5000}
                onClose={(_, reason) => {
                    if (reason !== "clickaway") setPageNotice(null);
                }}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            >
                <Alert
                    severity={pageNotice?.severity || "info"}
                    variant="filled"
                    onClose={() => setPageNotice(null)}
                    sx={{ width: "100%" }}
                >
                    {pageNotice?.message}
                </Alert>
            </Snackbar>

        </Box>
    );
}


export default EmployeesPayroll;
