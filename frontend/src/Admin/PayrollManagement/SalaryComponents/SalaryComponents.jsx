import React, { useEffect, useMemo, useState } from "react";

import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Snackbar,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";

import Add from "@mui/icons-material/Add";
import ArrowBack from "@mui/icons-material/ArrowBack";
import Close from "@mui/icons-material/Close";
import Delete from "@mui/icons-material/Delete";
import EditOutlined from "@mui/icons-material/EditOutlined";
import Percent from "@mui/icons-material/Percent";
import Search from "@mui/icons-material/Search";
import AccountBalanceWalletOutlined from "@mui/icons-material/AccountBalanceWalletOutlined";

import "./SalaryComponents.css";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";

/*
|--------------------------------------------------------------------------
| PAYROLL API
|--------------------------------------------------------------------------
|
*/
const PAYROLL_API_BASE_URL = String(
    import.meta.env.VITE_PAYROLL_API_BASE_URL || ""
).replace(/\/+$/, "");
const API_URL = `${PAYROLL_API_BASE_URL}/api`;

/*
|--------------------------------------------------------------------------
| EMPTY FORM
|--------------------------------------------------------------------------
*/

const EMPTY_FORM = {
    componentName: "",
    componentCode: "",
    componentType: "Earning",
    calculationType: "Percentage",
    isActive: true,
};

/*
|--------------------------------------------------------------------------
| NORMALIZE API RESPONSE
|--------------------------------------------------------------------------
*/

const normalizeComponent = (item) => ({
    salaryComponentId:
        item?.salaryComponentId ??
        item?.SalaryComponentId ??
        null,

    componentName:
        item?.componentName ??
        item?.ComponentName ??
        "",

    componentCode:
        item?.componentCode ??
        item?.ComponentCode ??
        "",

    componentType:
        item?.componentType ??
        item?.ComponentType ??
        "Earning",

    calculationType:
        item?.calculationType ??
        item?.CalculationType ??
        "Percentage",

    isActive:
        item?.isActive ??
        item?.IsActive ??
        true,

    createdDate:
        item?.createdDate ??
        item?.CreatedDate ??
        null,
});

/*
|--------------------------------------------------------------------------
| RESPONSE HELPER
|--------------------------------------------------------------------------
*/

const getResponseBody = async (response) => {
    const text = await response.text();

    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
};

/*
|--------------------------------------------------------------------------
| COMPONENT
|--------------------------------------------------------------------------
*/

export default function SalaryComponents() {
    const navigate = useNavigate();
    const { hasPermission } = useAuth();

    const permissionRoute = "/payroll/salary-components";

    const canView = hasPermission(permissionRoute, "view");
    const canCreate = hasPermission(permissionRoute, "create");
    const canEdit = hasPermission(permissionRoute, "edit");
    const canDelete = hasPermission(permissionRoute, "delete");

    const [components, setComponents] = useState([]);

    const [search, setSearch] = useState("");

    const [status, setStatus] = useState("All");

    const [typeFilter, setTypeFilter] = useState("All");

    const [loading, setLoading] = useState(true);

    const [dialogOpen, setDialogOpen] = useState(false);

    const [editingId, setEditingId] = useState(null);

    const [form, setForm] = useState(EMPTY_FORM);

    const [deleteId, setDeleteId] = useState(null);

    const [saving, setSaving] = useState(false);

    const [deleting, setDeleting] = useState(false);

    const [snackbar, setSnackbar] = useState({
        open: false,
        severity: "success",
        message: "",
    });

    /*
    |--------------------------------------------------------------------------
    | MESSAGE
    |--------------------------------------------------------------------------
    */

    const showMessage = (
        message,
        severity = "success"
    ) => {
        setSnackbar({
            open: true,
            severity,
            message,
        });
    };

    /*
    |--------------------------------------------------------------------------
    | LOAD COMPONENTS
    |--------------------------------------------------------------------------
    */

    const loadComponents = async () => {
        setLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/SalaryComponents`,
                {
                    method: "GET",
                    headers: {
                        Accept: "application/json",
                    },
                }
            );

            const body = await getResponseBody(response);

            if (!response.ok) {
                const message =
                    typeof body === "object"
                        ? body?.message ||
                          body?.title ||
                          body?.error
                        : body;

                throw new Error(
                    message ||
                        `Unable to load salary components (${response.status}).`
                );
            }

            const list = Array.isArray(body)
                ? body
                : Array.isArray(body?.data)
                ? body.data
                : Array.isArray(body?.items)
                ? body.items
                : [];

            setComponents(
                list.map(normalizeComponent)
            );
        } catch (error) {
            console.error(
                "Unable to load salary components:",
                error
            );

            setComponents([]);

            showMessage(
                error?.message ||
                    "Unable to load salary components.",
                "error"
            );
        } finally {
            setLoading(false);
        }
    };

    /*
    |--------------------------------------------------------------------------
    | INITIAL LOAD
    |--------------------------------------------------------------------------
    */

    useEffect(() => {
        loadComponents();
    }, []);

    /*
    |--------------------------------------------------------------------------
    | FILTERED COMPONENTS
    |--------------------------------------------------------------------------
    */

    const filteredComponents = useMemo(() => {
        const term = search
            .trim()
            .toLowerCase();

        return components.filter(
            (component) => {
                const name = String(
                    component.componentName || ""
                ).toLowerCase();

                const code = String(
                    component.componentCode || ""
                ).toLowerCase();

                const type = String(
                    component.componentType || ""
                ).toLowerCase();

                const matchesSearch =
                    !term ||
                    name.includes(term) ||
                    code.includes(term);

                const matchesStatus =
                    status === "All" ||
                    (status === "Active" &&
                        component.isActive) ||
                    (status === "Inactive" &&
                        !component.isActive);

                const matchesType =
                    typeFilter === "All" ||
                    type ===
                        typeFilter.toLowerCase();

                return (
                    matchesSearch &&
                    matchesStatus &&
                    matchesType
                );
            }
        );
    }, [
        components,
        search,
        status,
        typeFilter,
    ]);

    /*
    |--------------------------------------------------------------------------
    | CREATE
    |--------------------------------------------------------------------------
    */

    const openCreate = () => {
        if (!canCreate) {
            return;
        }

        setEditingId(null);

        setForm({
            ...EMPTY_FORM,
        });

        setDialogOpen(true);
    };

    /*
    |--------------------------------------------------------------------------
    | EDIT
    |--------------------------------------------------------------------------
    */

    const openEdit = (component) => {
        if (!canEdit) {
            return;
        }

        setEditingId(
            component.salaryComponentId
        );

        setForm({
            componentName:
                component.componentName || "",

            componentCode:
                component.componentCode || "",

            componentType:
                component.componentType ||
                "Earning",

            calculationType:
                component.calculationType ||
                "Percentage",

            isActive:
                Boolean(component.isActive),
        });

        setDialogOpen(true);
    };

    /*
    |--------------------------------------------------------------------------
    | CLOSE DIALOG
    |--------------------------------------------------------------------------
    */

    const closeDialog = () => {
        if (saving) {
            return;
        }

        setDialogOpen(false);

        setEditingId(null);

        setForm({
            ...EMPTY_FORM,
        });
    };

    /*
    |--------------------------------------------------------------------------
    | FORM UPDATE
    |--------------------------------------------------------------------------
    */

    const updateForm = (
        field,
        value
    ) => {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    };

    /*
    |--------------------------------------------------------------------------
    | CHANGE COMPONENT TYPE
    |--------------------------------------------------------------------------
    */

    const handleComponentTypeChange = (
        value
    ) => {
        setForm((current) => ({
            ...current,
            componentType: value,
        }));
    };

    /*
    |--------------------------------------------------------------------------
    | GENERATE CODE
    |--------------------------------------------------------------------------
    */

    const generateComponentCode = (
        componentName
    ) => {
        return String(componentName || "")
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "");
    };

    /*
    |--------------------------------------------------------------------------
    | SAVE COMPONENT
    |--------------------------------------------------------------------------
    */

    const saveComponent = async () => {
        const isEdit = editingId !== null;

        if (isEdit ? !canEdit : !canCreate) {
            return;
        }

        const name =
            form.componentName.trim();

        let code =
            form.componentCode.trim();

        /*
        Automatically generate code if empty.
        */
        if (!code) {
            code = generateComponentCode(
                name
            );
        }

        code = code.toUpperCase();

        /*
        Validation
        */

        if (!name) {
            showMessage(
                "Component name is required.",
                "error"
            );

            return;
        }

        if (!code) {
            showMessage(
                "Component code is required.",
                "error"
            );

            return;
        }

        if (
            !form.componentType ||
            ![
                "Earning",
                "Deduction",
            ].includes(
                form.componentType
            )
        ) {
            showMessage(
                "Please select a valid component type.",
                "error"
            );

            return;
        }

        if (
            !form.calculationType ||
            ![
                "Percentage",
                "Fixed",
            ].includes(
                form.calculationType
            )
        ) {
            showMessage(
                "Please select a valid calculation type.",
                "error"
            );

            return;
        }

        setSaving(true);

        const url = isEdit
            ? `${API_URL}/SalaryComponents/${editingId}`
            : `${API_URL}/SalaryComponents`;

        /*
        |--------------------------------------------------------------------------
        | PAYLOAD
        |--------------------------------------------------------------------------
        */

        const payload = {
            componentName: name,
            componentCode: code,
            componentType:
                form.componentType,
            calculationType:
                form.calculationType,
            isActive:
                Boolean(form.isActive),
        };

        try {
            const response =
                await fetch(url, {
                    method: isEdit
                        ? "PUT"
                        : "POST",

                    headers: {
                        "Content-Type":
                            "application/json",

                        Accept:
                            "application/json",
                    },

                    body: JSON.stringify(
                        payload
                    ),
                });

            const body =
                await getResponseBody(
                    response
                );

            if (!response.ok) {
                const message =
                    typeof body === "object"
                        ? body?.message ||
                          body?.title ||
                          body?.error
                        : body;

                throw new Error(
                    message ||
                        `Unable to ${
                            isEdit
                                ? "update"
                                : "create"
                        } salary component (${response.status}).`
                );
            }

            await loadComponents();

            showMessage(
                isEdit
                    ? "Salary component updated successfully."
                    : "Salary component created successfully.",
                "success"
            );

            closeDialog();
        } catch (error) {
            console.error(
                "Unable to save salary component:",
                error
            );

            showMessage(
                error?.message ||
                    "Unable to save salary component.",
                "error"
            );
        } finally {
            setSaving(false);
        }
    };

    /*
    |--------------------------------------------------------------------------
    | DELETE
    |--------------------------------------------------------------------------
    */

const confirmDelete = async () => {
    if (!deleteId || deleting) {
        return;
    }

    const idToDelete = Number(deleteId);

    setDeleting(true);

    try {
        const response = await fetch(
            `${API_URL}/SalaryComponents/${idToDelete}`,
            {
                method: "DELETE",
                headers: {
                    Accept: "application/json",
                },
            }
        );

        const body = await getResponseBody(response);

        if (!response.ok) {
            const message =
                typeof body === "object"
                    ? body?.message ||
                      body?.title ||
                      body?.error
                    : body;

            throw new Error(
                message ||
                    `Unable to delete salary component (${response.status}).`
            );
        }

        // Remove it from the current UI immediately.
        setComponents((current) =>
            current.filter(
                (component) =>
                    Number(component.salaryComponentId) !== idToDelete
            )
        );

        setDeleteId(null);

        showMessage(
            "Salary component deleted successfully.",
            "success"
        );
    } catch (error) {
        console.error(
            "Unable to delete salary component:",
            error
        );

        showMessage(
            error?.message ||
                "Unable to delete salary component.",
            "error"
        );
    } finally {
        setDeleting(false);
    }
};
    /*
    |--------------------------------------------------------------------------
    | CLOSE SNACKBAR
    |--------------------------------------------------------------------------
    */

    const closeSnackbar = () => {
        setSnackbar(
            (current) => ({
                ...current,
                open: false,
            })
        );
    };

    /*
    |--------------------------------------------------------------------------
    | PERMISSION CHECK
    |--------------------------------------------------------------------------
    */

    if (!canView) {
        return (
            <Box
                className="sc-salary-components-page"
                sx={{ padding: "60px", textAlign: "center" }}
            >
                <Typography variant="h5">
                    Access Denied
                </Typography>

                <Typography sx={{ mt: 1 }}>
                    You do not have permission to access this page.
                </Typography>
            </Box>
        );
    }

    /*
    |--------------------------------------------------------------------------
    | RENDER
    |--------------------------------------------------------------------------
    */

    return (
        <Box className="sc-salary-components-page">

            {/* =========================================================
                HEADER
            ========================================================= */}

            <Box className="sc-salary-components-header">

                <Box className="sc-salary-components-heading">
                    <IconButton
                        className="sc-salary-components-back"
                        aria-label="Back to Payroll Management"
                        onClick={() => navigate("/payroll")}
                    >
                        <ArrowBack />
                    </IconButton>

                    <Box>
                        <Typography
                            className="sc-salary-components-title"
                            component="h1"
                        >
                            Salary Components
                        </Typography>

                        <Typography
                            className="sc-salary-components-subtitle"
                        >
                            Manage earnings, allowances,
                            bonuses, deductions and
                            other salary components.
                        </Typography>
                    </Box>
                </Box>

                {canCreate && (
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={openCreate}
                        className="sc-salary-components-add-button"
                    >
                        Add Component
                    </Button>
                )}

            </Box>

            {/* =========================================================
                TOOLBAR
            ========================================================= */}

            <Paper
                elevation={0}
                className="sc-salary-components-toolbar"
            >

                <TextField
                    fullWidth
                    size="small"
                    value={search}
                    onChange={(event) =>
                        setSearch(
                            event.target.value
                        )
                    }
                    placeholder="Search components..."
                    className="sc-salary-components-search"
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <Search className="sc-salary-components-search-icon" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                <FormControl
                    size="small"
                    className="sc-salary-components-status"
                >
                    <InputLabel>
                        Status
                    </InputLabel>

                    <Select
                        value={status}
                        label="Status"
                        onChange={(event) =>
                            setStatus(
                                event.target.value
                            )
                        }
                    >
                        <MenuItem value="All">
                            All Status
                        </MenuItem>

                        <MenuItem value="Active">
                            Active
                        </MenuItem>

                        <MenuItem value="Inactive">
                            Inactive
                        </MenuItem>
                    </Select>
                </FormControl>

                <FormControl
                    size="small"
                    className="sc-salary-components-type-filter"
                >
                    <InputLabel>
                        Type
                    </InputLabel>

                    <Select
                        value={typeFilter}
                        label="Type"
                        onChange={(event) =>
                            setTypeFilter(
                                event.target.value
                            )
                        }
                    >
                        <MenuItem value="All">
                            All Types
                        </MenuItem>

                        <MenuItem value="Earning">
                            Earnings
                        </MenuItem>

                        <MenuItem value="Deduction">
                            Deductions
                        </MenuItem>
                    </Select>
                </FormControl>

            </Paper>

            {/* =========================================================
                COUNT
            ========================================================= */}

            <Box className="sc-salary-components-count">
                {filteredComponents.length}{" "}
                {filteredComponents.length ===
                1
                    ? "component"
                    : "components"}
            </Box>

            {/* =========================================================
                LOADING
            ========================================================= */}

            {loading ? (
                <Paper
                    elevation={0}
                    className="sc-salary-components-empty"
                >
                    <Typography>
                        Loading salary components...
                    </Typography>
                </Paper>
            ) : filteredComponents.length ===
              0 ? (

                /* =====================================================
                   EMPTY
                ===================================================== */

                <Paper
                    elevation={0}
                    className="sc-salary-components-empty"
                >
                    <Box className="sc-salary-components-empty-icon">
                        <AccountBalanceWalletOutlined />
                    </Box>

                    <Typography
                        className="sc-salary-components-empty-title"
                    >
                        No salary components found
                    </Typography>

                    <Typography
                        className="sc-salary-components-empty-text"
                    >
                        Create your first earning
                        or deduction component
                        to use it in payroll
                        templates.
                    </Typography>

                    {canCreate && (
                        <Button
                            variant="contained"
                            startIcon={<Add />}
                            onClick={openCreate}
                        >
                            Add Component
                        </Button>
                    )}
                </Paper>

            ) : (

                /* =====================================================
                   COMPONENT GRID
                ===================================================== */

                <Box className="sc-salary-components-grid">

                    {filteredComponents.map(
                        (component) => {

                            const isEarning =
                                String(
                                    component.componentType ||
                                        ""
                                ).toLowerCase() ===
                                "earning";

                            return (
                                <Paper
                                    key={
                                        component.salaryComponentId
                                    }
                                    elevation={0}
                                    className="sc-salary-component-card"
                                >

                                    {/* TOP */}

                                    <Box className="sc-salary-component-card-top">

                                        <Box
                                            className={
                                                isEarning
                                                    ? "sc-salary-component-icon"
                                                    : "sc-salary-component-icon sc-deduction"
                                            }
                                        >
                                            {isEarning ? (
                                                <AccountBalanceWalletOutlined />
                                            ) : (
                                                <Percent />
                                            )}
                                        </Box>

                                        <Chip
                                            label={
                                                component.isActive
                                                    ? "Active"
                                                    : "Inactive"
                                            }
                                            size="small"
                                            className={
                                                component.isActive
                                                    ? "sc-salary-component-status-active"
                                                    : "sc-salary-component-status-inactive"
                                            }
                                        />

                                    </Box>

                                    {/* NAME */}

                                    <Typography
                                        className="sc-salary-component-name"
                                    >
                                        {
                                            component.componentName
                                        }
                                    </Typography>

                                    {/* CODE */}

                                    <Typography
                                        className="sc-salary-component-code"
                                    >
                                        {
                                            component.componentCode
                                        }
                                    </Typography>

                                    {/* DETAILS */}

                                    <Box className="sc-salary-component-details">

                                        <Box>
                                            <Typography
                                                className="sc-salary-component-detail-label"
                                            >
                                                TYPE
                                            </Typography>

                                            <Typography
                                                className="sc-salary-component-detail-value"
                                            >
                                                {
                                                    component.componentType
                                                }
                                            </Typography>
                                        </Box>

                                        <Box>
                                            <Typography
                                                className="sc-salary-component-detail-label"
                                            >
                                                CALCULATION
                                            </Typography>

                                            <Typography
                                                className="sc-salary-component-detail-value"
                                            >
                                                {
                                                    component.calculationType
                                                }
                                            </Typography>
                                        </Box>

                                    </Box>

                                    {/* ACTIONS */}

                                    <Box className="sc-salary-component-actions">

                                        {canEdit && (
                                            <Tooltip title="Edit">
                                                <IconButton
                                                    onClick={() =>
                                                        openEdit(
                                                            component
                                                        )
                                                    }
                                                >
                                                    <EditOutlined />
                                                </IconButton>
                                            </Tooltip>
                                        )}

                                        {canDelete && (
                                            <Tooltip title="Delete">
                                                <IconButton
                                                    color="error"
                                                    onClick={() =>
                                                        setDeleteId(
                                                            component.salaryComponentId
                                                        )
                                                    }
                                                >
                                                    <Delete />
                                                </IconButton>
                                            </Tooltip>
                                        )}

                                    </Box>

                                </Paper>
                            );
                        }
                    )}

                </Box>
            )}

            {/* =========================================================
                ADD / EDIT DIALOG
            ========================================================= */}

            <Dialog className="spark-dialog-sized spark-dialog--form"
                open={dialogOpen}
                onClose={closeDialog}
                fullWidth
                maxWidth="sm"
                slotProps={{
                  paper: {
                    className: "sc-salary-component-dialog-paper"
                  }
                }}
            >

                <DialogTitle className="sc-salary-component-dialog-title">
                    <Box className="sc-salary-component-dialog-heading">
                        <Box className="sc-salary-component-dialog-icon">
                            <AccountBalanceWalletOutlined />
                        </Box>
                        <Box>
                            <Typography component="h2" className="sc-salary-component-dialog-title-text">
                                {editingId !== null
                                    ? "Edit Salary Component"
                                    : "Add Salary Component"}
                            </Typography>
                            <Typography className="sc-salary-component-dialog-subtitle">
                                Define how this item is calculated in payroll.
                            </Typography>
                        </Box>
                    </Box>

                    <IconButton
                        onClick={closeDialog}
                        disabled={saving}
                        className="salary-component-dialog-close"
                        aria-label="Close dialog"
                    >
                        <Close />
                    </IconButton>

                </DialogTitle>

                <DialogContent className="sc-salary-component-dialog-content">
                    <Box className="sc-salary-component-form-grid">

                        {/* NAME */}

                        <TextField
                            fullWidth
                            required
                            label="Component Name"
                            value={
                                form.componentName
                            }
                            onChange={(event) =>
                                updateForm(
                                    "componentName",
                                    event.target.value
                                )
                            }
                            placeholder="e.g. Basic Salary"
                            className="sc-salary-component-form-field"
                        />

                        {/* CODE */}

                        <TextField
                            fullWidth
                            required
                            label="Component Code"
                            value={
                                form.componentCode
                            }
                            onChange={(event) =>
                                updateForm(
                                    "componentCode",
                                    event.target.value
                                        .toUpperCase()
                                        .replace(
                                            /\s+/g,
                                            "_"
                                        )
                                )
                            }
                            placeholder="e.g. BASIC_SALARY"
                            helperText="Use a unique code without spaces."
                            className="sc-salary-component-form-field"
                        />

                        {/* TYPE */}

                        <FormControl fullWidth className="sc-salary-component-form-field">
                            <InputLabel>
                                Component Type
                            </InputLabel>

                            <Select
                                value={
                                    form.componentType
                                }
                                label="Component Type"
                                onChange={(event) =>
                                    handleComponentTypeChange(
                                        event.target.value
                                    )
                                }
                            >
                                <MenuItem value="Earning">
                                    Earning
                                </MenuItem>

                                <MenuItem value="Deduction">
                                    Deduction
                                </MenuItem>
                            </Select>
                        </FormControl>

                        {/* CALCULATION TYPE */}

                        <FormControl fullWidth className="sc-salary-component-form-field">
                            <InputLabel>
                                Calculation Type
                            </InputLabel>

                            <Select
                                value={
                                    form.calculationType
                                }
                                label="Calculation Type"
                                onChange={(event) =>
                                    updateForm(
                                        "calculationType",
                                        event.target.value
                                    )
                                }
                            >
                                <MenuItem value="Percentage">
                                    Percentage
                                </MenuItem>

                                <MenuItem value="Fixed">
                                    Fixed Amount
                                </MenuItem>
                            </Select>
                        </FormControl>

                        {/* STATUS */}

                        <FormControl fullWidth className="sc-salary-component-form-field sc-salary-component-status-field">
                            <InputLabel>
                                Status
                            </InputLabel>

                            <Select
                                value={
                                    form.isActive
                                        ? "Active"
                                        : "Inactive"
                                }
                                label="Status"
                                onChange={(event) =>
                                    updateForm(
                                        "isActive",
                                        event.target.value ===
                                            "Active"
                                    )
                                }
                            >
                                <MenuItem value="Active">
                                    Active
                                </MenuItem>

                                <MenuItem value="Inactive">
                                    Inactive
                                </MenuItem>
                            </Select>
                        </FormControl>

                    </Box>

                </DialogContent>

                <DialogActions className="sc-salary-component-dialog-actions">

                    <Button
                        onClick={closeDialog}
                        disabled={saving}
                        className="sc-salary-component-cancel-button"
                    >
                        Cancel
                    </Button>

                    {((editingId !== null && canEdit) ||
                        (editingId === null && canCreate)) && (
                        <Button
                            variant="contained"
                            onClick={saveComponent}
                            disabled={saving}
                            className="sc-salary-component-submit-button"
                        >
                            {saving
                                ? "Saving..."
                                : editingId !== null
                                ? "Save Changes"
                                : "Create Component"}
                        </Button>
                    )}

                </DialogActions>

            </Dialog>

            {/* =========================================================
                DELETE CONFIRMATION
            ========================================================= */}

            <Dialog className="spark-dialog-sized spark-dialog--confirmation"
                open={Boolean(deleteId)}
                onClose={() =>
                    deleting
                        ? null
                        : setDeleteId(null)
                }
                maxWidth="xs"
                fullWidth
            >

                <DialogTitle>
                    Delete Salary Component?
                </DialogTitle>

                <DialogContent>

                    <Typography color="text.secondary">
                        This component may already
                        be used by payroll templates.
                        Delete it only if you are
                        sure it is no longer needed.
                    </Typography>

                </DialogContent>

                <DialogActions className="sc-salary-component-delete-actions">

                    <Button
                        onClick={() =>
                            setDeleteId(null)
                        }
                        disabled={deleting}
                    >
                        Cancel
                    </Button>

                    {canDelete && (
                        <Button
                            color="error"
                            variant="contained"
                            onClick={confirmDelete}
                            disabled={deleting}
                        >
                            {deleting
                                ? "Deleting..."
                                : "Delete"}
                        </Button>
                    )}

                </DialogActions>

            </Dialog>

            {/* =========================================================
                SNACKBAR
            ========================================================= */}

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={closeSnackbar}
                anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right",
                }}
            >

                <Alert
                    severity={
                        snackbar.severity
                    }
                    variant="filled"
                    onClose={
                        closeSnackbar
                    }
                >
                    {
                        snackbar.message
                    }
                </Alert>

            </Snackbar>

        </Box>
    );
}
