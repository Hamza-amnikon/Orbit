import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Routes, Route, Outlet, useLocation, Navigate } from "react-router-dom";
import RouteErrorBoundary from "./RouteErrorBoundary";
import { syncPermissions } from "../Admin/Services/PermissionService";
import { useAuth } from "../context/AuthContext";
import {
    getCachedAuthenticatedProfilePhoto,
    loadAuthenticatedProfilePhoto,
} from "../Admin/Services/ProfilePhotoService";
import SparkLoadingScreen from "../components/ui/SparkLoadingScreen";


import DashboardLayout from "../components/layout/DashboardLayout/DashboardLayout";

const Dashboard = lazy(() => import("../pages/Dashboard/Dashboard"));
const Attendance = lazy(() => import("../Admin/AttendanceManagement/Attendance"));
const Approval = lazy(() => import("../Admin/Approvals/Approval"));
const Payroll = lazy(() => import("../Admin/PayrollManagement/Payroll"));
const AdvanceSalary = lazy(() => import("../Admin/PayrollManagement/AdvanceSalary/AdvanceSalary"));
const AdvanceSalaryRequest = lazy(() => import("../Admin/PayrollManagement/AdvanceSalary/AdvanceSalaryRequest"));
const MyAdvanceSalary = lazy(() => import("../Admin/PayrollManagement/AdvanceSalary/MyAdvanceSalary"));
const Reports = lazy(() => import("../pages/Reports/Reports"));
const Tickets = lazy(() => import("../pages/Tickets/Tickets"));

const HolidayEvents = lazy(() => import("../Admin/AttendanceManagement/Holiday/Holiday"));
import Login from "../pages/Login/Login";
import AuthCallback from "./AuthCallback";
import PrivateRoute from "./PrivateRoute";
import { Box as MuiLayoutBox, Typography as MuiText } from "@mui/material";


// ================= Admin =================

const Employees = lazy(() => import("../Admin/Employees/EmployeeManagement/Employees"));
const AddEmployee = lazy(() => import("../Admin/Employees/EmployeeManagement/AddEmployee"));
const EmployeeList = lazy(() => import("../Admin/Employees/EmployeeManagement/EmployeeList"));
const Departments = lazy(() => import("../Admin/Employees/Departments/Departments"));
const Designations = lazy(() => import("../Admin/Employees/Designations/Designations"));
const Locations = lazy(() => import("../Admin/Employees/Locations/Locations"));
const EmployeeType = lazy(() => import("../Admin/Employees/EmployeeType/EmployeeType"));
const Role = lazy(() => import("../Admin/Roles/Role"));

const LeaveDashboard = lazy(() => import("../Admin/Leave/LeaveManagement/LeaveDashboard"));
const LeaveTypes = lazy(() => import("../Admin/Leave/LeaveTypes/LeaveTypes"));
const LeaveRequests = lazy(() => import("../Admin/Leave/LeaveRequests/LeaveRequests"));
const LeaveTakenHistory = lazy(() => import("../Admin/Leave/LeaveTakenHistory/LeaveTakenHistory"));
const LeaveOverview = lazy(() => import("../Admin/Leave/LeaveOverview/LeaveOverview"));
const LeavePolicy = lazy(() => import("../Admin/Leave/LeavePolicy/LeavePolicy"));
const LeaveBalance = lazy(() => import("../Admin/Leave/LeaveManagement/LeaveBalance/LeaveBalance"));
const LeaveReports = lazy(() => import("../Admin/Leave/LeaveReports/LeaveReports"));

const Hierarchy = lazy(() => import("../Admin/Employees/EmployeeHierarchy/Hierarchy"));

const PayrollDashboard = lazy(() => import("../Admin/PayrollManagement/PayrollDashboard/PayrollDashboard"));
const PayslipTemplates = lazy(() => import("../Admin/PayrollManagement/PayslipTemplates/PayslipTemplates"));
const CreatePayslipTemplate = lazy(() => import("../Admin/PayrollManagement/PayslipTemplates/CreatePayslipTemplate/CreatePayslipTemplate"));
const PayrollProcess = lazy(() => import("../Admin/PayrollManagement/PayrollProcess/PayrollProcess"));
const EmployeesPayroll = lazy(() => import("../Admin/PayrollManagement/EmployeesPayroll/EmployeesPayroll"));
const EmployeesHistory = lazy(() => import("../Admin/PayrollManagement/PayrollHistory/PayrollHistory"));
const SalaryComponents = lazy(() => import("../Admin/PayrollManagement/SalaryComponents/SalaryComponents"));

const DocumentManagement = lazy(() => import("../Admin/DocumentManagement/DocumentManagement"));
const SettingsDashboard = lazy(() => import("../Admin/Settings/SettingsDashboard"));

const MyAttendance = lazy(() => import("../Admin/AttendanceManagement/My Attendance/Attendance"));
const WeekOffSwaps = lazy(() => import("../Admin/AttendanceManagement/WeekOffSwaps"));
const MyLeave = lazy(() => import("../Admin/Leave/MyLeave/Leave/Leave"));
const MyPayroll = lazy(() => import("../Admin/PayrollManagement/MyPayroll/Payrolls"));
const MyDashboard = lazy(() => import("../Admin/MyDashboard/Dashboard"));

const AttendanceLogs = lazy(() => import("../Admin/AttendanceManagement/AttendanceLogs/AttendanceLogs"));
const TeamAttendance = lazy(() => import("../Admin/AttendanceManagement/TeamAttendance/TeamAttendance"));
const AttendanceDashboard = lazy(() => import("../Admin/AttendanceManagement/Dashboard/AttendanceDashboard"));
const ShiftManagement = lazy(() => import("../Admin/AttendanceManagement/ShiftManagement/ShiftManagement"));
const AttendanceReports = lazy(() => import("../Admin/AttendanceManagement/Reports/AttendanceReports"));
const CompOff = lazy(() => import("../Admin/Leave/CompOff/CompOff"));

const PermissionManagement = lazy(() => import("../Admin/PermissionManagement/Permissions"));
const ReimbursementDashboard = lazy(() => import("../Admin/Reimbursement/ReimbursementDashboard"));
const MyReimbursement = lazy(() => import("../Admin/Reimbursement/MyReimbursement"));
const ReimbursementRequest = lazy(() => import("../Admin/Reimbursement/Reimbursement"));


const MyReimbursements = lazy(() => import("../Admin/Reimbursement/MyReimbursement"));

const Policy = lazy(() => import("../Admin/Policy/Policy"));
const PolicyDashboard = lazy(() => import("../Admin/Policy/PolicyDashboard"));
const CompanyPolicy = lazy(() => import("../Admin/Policy/CompanyPolicy"));
/* ============================================================
   PERMISSION PAGE CATALOG

   IMPORTANT:
   This is the list used by the Permission Management page.

   Each page appears ONCE.

   The six actions are displayed as columns:

   VIEW
   CREATE
   EDIT
   DELETE
   APPROVE
   EXPORT
============================================================ */

export const PERMISSION_PAGES = [
    // ========================================================
    // DASHBOARD
    // ========================================================

    {
        module: "Dashboard",
        pageName: "Dashboard",
        route: "/dashboard",
    },
    {
        module: "Dashboard",
        pageName: "My Dashboard",
        route: "/MyDashboard",
    },
    // ========================================================
    // EMPLOYEE MANAGEMENT
    // ========================================================

    {
        module: "Employee Management",
        pageName: "Employees",
        route: "/employees",
    },
    {
        module: "Employee Management",
        pageName: "Add Employee",
        route: "/employees/add",
    },
    {
        module: "Employee Management",
        pageName: "Employee List",
        route: "/employees/list",
    },
    {
        module: "Employee Management",
        pageName: "Departments",
        route: "/employees/departments",
    },
    {
        module: "Employee Management",
        pageName: "Designations",
        route: "/employees/designations",
    },
    {
        module: "Employee Management",
        pageName: "Locations",
        route: "/employees/locations",
    },
    {
        module: "Employee Management",
        pageName: "Employee Type",
        route: "/employees/types",
    },
    {
        module: "Employee Management",
        pageName: "Roles",
        route: "/employees/roles",
    },
    {
        module: "Employee Management",
        pageName: "Employee Hierarchy",
        route: "/employees/EmployeeHierarchy",
    },
    // ========================================================
    // ATTENDANCE MANAGEMENT
    // ========================================================

    {
        module: "Attendance Management",
        pageName: "Attendance",
        route: "/attendance",
    },
    {
        module: "Attendance Management",
        pageName: "My Attendance",
        route: "/attendance/my-attendance",
    },
    {
        module: "Attendance Management",
        pageName: "Attendance Logs",
        route: "/attendance/logs",
    },
    {
        module: "Attendance Management",
        pageName: "Regularization Requests",
        route: "/attendance/regularization-requests",
    },
    {
        module: "Attendance Management",
        pageName: "Team Attendance",
        route: "/attendance/team-logs",
    },
    {
        module: "Attendance Management",
        pageName: "Attendance Dashboard",
        route: "/attendance/dashboard",
    },
    {
        module: "Attendance Management",
        pageName: "Attendance Reports",
        route: "/attendance/reports",
    },
    {
        module: "Attendance Management",
        pageName: "Shift Management",
        route: "/attendance/shifts",
    },
    {
        module: "Attendance Management",
        pageName: "Holiday",
        route: "/attendance/Holiday",
    },

    // ========================================================
    // LEAVE MANAGEMENT
    // ========================================================

    {
        module: "Leave Management",
        pageName: "Leave Dashboard",
        route: "/leave",
    },
    {
        module: "Leave Management",
        pageName: "Leave Overview",
        route: "/leave/overview",
    },
    {
        module: "Leave Management",
        pageName: "Leave Balance",
        route: "/leave/balance",
    },
    {
        module: "Leave Management",
        pageName: "Leave Types",
        route: "/leave/types",
    },
    {
        module: "Leave Management",
        pageName: "Leave Policies",
        route: "/leave/policies",
    },
    {
        module: "Leave Management",
        pageName: "Leave Requests",
        route: "/leave/requests",
    },
    {
        module: "Leave Management",
        pageName: "Leave Taken History",
        route: "/leave/history",
    },
    {
        module: "Leave Management",
        pageName: "My Leave",
        route: "/leave/my-leave",
    },
    {
        module: "Leave Management",
        pageName: "Leave Reports",
        route: "/leave/reports",
    },
    {
        module: "Leave Management",
        pageName: "Comp Off",
        route: "/admin/leave/compoff",
    },

    // ========================================================
    // PAYROLL
    // ========================================================

    {
        module: "Payroll",
        pageName: "Payroll",
        route: "/payroll",
    },
    {
        module: "Payroll",
        pageName: "My Payroll",
        route: "/employee/payroll",
    },
    {
        module: "Payroll",
        pageName: "Payroll Dashboard",
        route: "/payroll/dashboard",
    },
    {
        module: "Payroll",
        pageName: "Payslip Templates",
        route: "/payroll/payslip-templates",
    },
    {
        module: "Payroll",
        pageName: "Create Payslip Template",
        route: "/payroll/payslip-templates/create",
    },
    {
        module: "Payroll",
        pageName: "Payroll Process",
        route: "/payroll/process",
    },
    {
        module: "Payroll",
        pageName: "Employees Payroll",
        route: "/payroll/employees",
    },
    {
        module: "Payroll",
        pageName: "Payroll History",
        route: "/payroll/history",
    },
    {
        module: "Payroll",
        pageName: "Salary Components",
        route: "/payroll/salary-components",
    },
    {
        module: "Payroll",
        pageName: "Advance Salary",
        route: "/payroll/advance-salary",
    },
    {
        module: "Payroll",
        pageName: "Request Advance Salary",
        route: "/payroll/my-advance-salary",
    },

    // ========================================================
    // REPORTS
    // ========================================================

    {
        module: "Reports",
        pageName: "Reports",
        route: "/reports",
    },

    // ========================================================
    // TICKETS
    // ========================================================

    {
        module: "Tickets",
        pageName: "Tickets",
        route: "/tickets",
    },

    // ========================================================
    // DOCUMENT MANAGEMENT
    // ========================================================

    {
        module: "Document Management",
        pageName: "Documents",
        route: "/documents",
    },

    // ========================================================
    // SETTINGS
    // ========================================================

    {
        module: "Settings",
        pageName: "Profile",
        route: "/settings",
    },

    // ========================================================
    // PERMISSION MANAGEMENT
    // ========================================================

    {
        module: "Access Control",
        pageName: "Permissions",
        route: "/permission-management",
    },

    {
        module: "Approval",
        pageName: "Approvals",
        route: "/approvals",
    },

    {
        module: "Reimbursement",
        pageName: "Reimbursements",
        route: "/reimbursements",
    },
    {
        module: "Reimbursement",
        pageName: "Reimbursements",
        route: "/reimbursements/My",
    },
        {
        module: "Reimbursement",
        pageName: "Reimbursements",
        route: "/reimbursements/requests",
    },
{
    module: "Company Policy",
    pageName: "Policy",
    route: "/policy",
},

{
    module: "Company Policy",
    pageName: "Policy Management",
    route: "/policy-management",
},

{
    module: "Company Policy",
    pageName: "Company Policies",
    route: "/company-policies",
},

];


/* ============================================================
   ROUTES
============================================================ */

function PermissionGuard() {
    const {
        hasPermission,
        onboardingStep,
        loading,
        profileLoading,
        sparkAccessLoading,
    } = useAuth();

    const location = useLocation();

    if (
        loading ||
        profileLoading ||
        sparkAccessLoading
    ) {
        return <SparkLoadingScreen title="Checking your access" description="Verifying your account permissions." />;
    }

    const isRequiredPolicyPage =
        location.pathname.toLowerCase().replace(/\/$/, "") === "/company-policies" &&
        onboardingStep === "policies";
    const isAttendanceRegularizationPage =
        location.pathname.toLowerCase().replace(/\/$/, "") === "/attendance/regularization-requests";
    const isWeekOffSwapPage =
        location.pathname.toLowerCase().replace(/\/$/, "") === "/attendance/weekoff-swaps";
    const isAdvanceSalaryRequestPage =
        location.pathname.toLowerCase().replace(/\/$/, "") === "/payroll/advance-salary/request";
    const allowed =
        isRequiredPolicyPage ||
        hasPermission(location.pathname, "view") ||
        isWeekOffSwapPage ||
        (isAttendanceRegularizationPage && hasPermission("/attendance/logs", "view")) ||
        (isAdvanceSalaryRequestPage && hasPermission("/payroll/my-advance-salary", "create"));

    if (!allowed) {
        return (
            <MuiLayoutBox
                style={{
                    padding: "60px",
                    textAlign: "center"
                }}
             component="div">
                <MuiText component="h2" variant="h5">Access Denied</MuiText>
                <MuiText component="p" variant="body1">
                    You do not have permission to access this page.
                </MuiText>
            </MuiLayoutBox>
        );
    }

    return <Outlet />;
}

function OnboardingGuard() {
    const {
        sparkAccessGranted,
        sparkAccessLoading,
        onboardingStep,
        loading,
        profileLoading,
        profile,
        hasPermission,
    } = useAuth();

    const location = useLocation();
    const [profilePhotoStatus, setProfilePhotoStatus] = useState("checking");
    const uploadConfirmedRef = useRef(false);
    const profilePhotoUrl = profile?.photoUrl ?? profile?.PhotoUrl ?? "";

    useEffect(() => {
        const markPhotoUploaded = () => {
            uploadConfirmedRef.current = true;
            setProfilePhotoStatus("ready");
        };

        window.addEventListener("spark:profile-photo-updated", markPhotoUploaded);
        return () => window.removeEventListener("spark:profile-photo-updated", markPhotoUploaded);
    }, []);

    useEffect(() => {
        if (loading || profileLoading) return;
        if (uploadConfirmedRef.current) {
            setProfilePhotoStatus("ready");
            return;
        }
        if (!profile) {
            setProfilePhotoStatus("unavailable");
            return;
        }
        if (!profilePhotoUrl) {
            setProfilePhotoStatus("missing");
            return;
        }

        const cachedPhoto = getCachedAuthenticatedProfilePhoto(profilePhotoUrl);
        if (cachedPhoto) {
            setProfilePhotoStatus("ready");
            return;
        }

        let active = true;
        setProfilePhotoStatus("checking");
        loadAuthenticatedProfilePhoto(profilePhotoUrl)
            .then((photoUrl) => {
                if (!active || uploadConfirmedRef.current) return;
                setProfilePhotoStatus(photoUrl ? "ready" : "missing");
            })
            .catch(() => {
                if (active && !uploadConfirmedRef.current) {
                    // If the image endpoint cannot supply the image, require a
                    // new upload rather than allowing the missing-photo gate to
                    // be bypassed.
                    setProfilePhotoStatus("missing");
                }
            });

        return () => { active = false; };
    }, [loading, profileLoading, profilePhotoUrl]);

    /*
    =========================================================
    WAIT FOR AUTH + PROFILE + SPARK ACCESS
    =========================================================

    Do not redirect the employee to Settings until the
    onboarding access check has completed.
    =========================================================
    */

    if (
        loading ||
        profileLoading ||
        sparkAccessLoading
    ) {
        return <SparkLoadingScreen title="Preparing your workspace" description="Loading your profile and onboarding status." />;
    }

    if (profilePhotoStatus === "checking") {
        return <SparkLoadingScreen title="Checking your profile" description="Confirming your profile photo and required onboarding documents." />;
    }

    const pathname =
        location.pathname
            .toLowerCase()
            .replace(/\/$/, "") || "/";


    /*
    =========================================================
    SETTINGS IS ALWAYS AVAILABLE
    =========================================================

    Employees who have not completed onboarding must be able
    to open Settings and upload/complete their documents.
    =========================================================
    */

    const isSettings =
        pathname === "/settings" ||
        pathname.startsWith("/settings/");

    const arrivedForPhotoRequirement =
        new URLSearchParams(location.search).get("photoRequired") === "1";

    // Settings can refresh a stale auth profile after login. Once both the
    // photo and full onboarding access are confirmed, finish the interrupted
    // redirect instead of leaving the employee stranded on Profile.
    if (
        isSettings &&
        arrivedForPhotoRequirement &&
        profilePhotoStatus === "ready" &&
        sparkAccessGranted === true
    ) {
        return <Navigate to="/dashboard" replace />;
    }

    if (profilePhotoStatus === "missing" && !isSettings) {
        return <Navigate to="/settings?photoRequired=1" replace state={{ from: location }} />;
    }

    const isCompanyPolicies =
        pathname === "/company-policies";


    /*
    =========================================================
    HR DOCUMENT MANAGEMENT
    =========================================================

    Keep /documents available to users who already have the
    normal Document Management permission.

    This does not give ordinary employees access to HR
    Document Management.
    =========================================================
    */

    const isHrDocuments =
        pathname === "/documents";

    const canAccessHrDocuments =
        hasPermission(
            "/documents",
            "view"
        );


    /*
    =========================================================
    FULL SPARK ACCESS
    =========================================================

    Required documents are approved and every published policy
    requiring acknowledgement is acknowledged. Normal role and
    permission checks continue through PermissionGuard.
    =========================================================
    */

    if (sparkAccessGranted === true) {
        return <Outlet />;
    }

    if (onboardingStep === "policies") {
        if (isCompanyPolicies) {
            return <Outlet />;
        }

        return <Navigate to="/company-policies" replace />;
    }


    /*
    =========================================================
    INCOMPLETE ONBOARDING
    =========================================================

    If documents are not approved yet, the employee can use
    Settings (plus HR Document Management when their normal
    role explicitly has that permission).
    =========================================================
    */

    if (
        isSettings ||
        (
            isHrDocuments &&
            canAccessHrDocuments
        )
    ) {
        return <Outlet />;
    }


    /*
    =========================================================
    BLOCK DIRECT URL ACCESS
    =========================================================

    Typing /dashboard, /leave, /payroll, etc. manually must
    still redirect the incomplete employee to Settings.
    =========================================================
    */

    return (
        <Navigate
            to="/settings"
            replace
        />
    );
}

function AppRoutes() {

    const { isAuthenticated, loading: authLoading } = useAuth();

    useEffect(() => {
        if (authLoading || !isAuthenticated) {
            return;
        }

        const registerPermissions = async () => {
            try {
                await syncPermissions(PERMISSION_PAGES);

                // The Permission screen reads its catalog from the API. Notify
                // it after the catalog sync so it can refresh if it mounted
                // while the request was still in flight.
                window.dispatchEvent(new Event("spark:permissions-synced"));

                console.log(
                    "Permission pages synchronized successfully."
                );
            } catch (error) {
                console.error(
                    "Permission page synchronization failed:",
                    error
                );
            }
        };

        registerPermissions();
    }, [authLoading, isAuthenticated]);

    return (
        <RouteErrorBoundary>
        <Suspense
            fallback={
                <SparkLoadingScreen title="Opening your workspace" description="Loading the page you selected." />
            }
        >
        <Routes>


            {/* ================= Public ================= */}

            <Route
                path="/login"
                element={<Login />}
            />

            <Route
                path="/auth/callback"
                element={<AuthCallback />}
            />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* ================= Private ================= */}

            <Route element={<PrivateRoute />}>

                <Route element={<OnboardingGuard />}>

                    <Route element={<PermissionGuard />}>

                        <Route element={<DashboardLayout />}>

                        <Route
                            path="/dashboard"
                            element={<Dashboard />}
                        />

                        {/* ================= Employees ================= */}

                        <Route
                            path="/employees"
                            element={<Employees />}
                        />

                        <Route
                            path="/employees/add"
                            element={<AddEmployee />}
                        />

                        <Route
                            path="/employees/list"
                            element={<EmployeeList />}
                        />

                        <Route
                            path="/employees/departments"
                            element={<Departments />}
                        />

                        <Route
                            path="/employees/designations"
                            element={<Designations />}
                        />

                        <Route
                            path="/employees/locations"
                            element={<Locations />}
                        />

                        <Route
                            path="/employees/types"
                            element={<EmployeeType />}
                        />

                        <Route
                            path="/employees/roles"
                            element={<Role />}
                        />

                        {/* <Route
                        path="/employees/my-dashboard"
                        element={<Dashboard />}
                    /> */}

                        <Route
                            path="/employees/EmployeeHierarchy"
                            element={<Hierarchy />}
                        />

                        {/* ================= Attendance ================= */}

                        <Route
                            path="/attendance"
                            element={<Attendance />}
                        />

                        <Route
                            path="/attendance/my-attendance"
                            element={<MyAttendance />}
                        />

                        <Route
                            path="/attendance/weekoff-swaps"
                            element={<WeekOffSwaps />}
                        />

                        <Route
                            path="/attendance/logs"
                            element={<AttendanceLogs />}
                        />

                        <Route
                            path="/attendance/regularization-requests"
                            element={<Approval attendanceOnly />}
                        />

                        <Route
                            path="/attendance/team-logs"
                            element={<TeamAttendance />}
                        />

                        <Route
                            path="/attendance/dashboard"
                            element={<AttendanceDashboard />}
                        />

                        <Route
                            path="/attendance/reports"
                            element={<AttendanceReports />}
                        />

                        <Route
                            path="/attendance/shifts"
                            element={<ShiftManagement />}
                        />

                        <Route
                            path="/attendance/Holiday"
                            element={<HolidayEvents />}
                        />

                        {/* Leave */}
                        <Route path="/leave" element={<LeaveDashboard />} />
                        <Route path="/leave/overview" element={<LeaveOverview />} />
                        <Route path="/leave/balance" element={<LeaveBalance />} />
                        <Route path="/leave/types" element={<LeaveTypes />} />
                        <Route path="/leave/policies" element={<LeavePolicy />} />
                        <Route path="/leave/requests" element={<LeaveRequests />} />
                        <Route path="/leave/history" element={<LeaveTakenHistory />} />
                        <Route path="/leave/my-leave" element={<MyLeave />} />
                        <Route path="/leave/reports" element={<LeaveReports />} />
                        <Route
                            path="/admin/leave/compoff"
                            element={<CompOff />}
                        />



                        {/* {PayRolls } */}
                        <Route
                            path="/employee/payroll"
                            element={<MyPayroll />}
                        />

                        <Route
                            path="/payroll"
                            element={<Payroll />}
                        />

                        <Route
                            path="/payroll/dashboard"
                            element={<PayrollDashboard />}
                        />

                        <Route
                            path="/payroll/payslip-templates"
                            element={<PayslipTemplates />}
                        />

                        <Route
                            path="/payroll/payslip-templates/create"
                            element={<CreatePayslipTemplate />}
                        />

                        <Route
                            path="/payroll/process"
                            element={<PayrollProcess />}
                        />

                        <Route
                            path="/payroll/employees"
                            element={<EmployeesPayroll />}
                        />

                        <Route
                            path="/payroll/history"
                            element={<EmployeesHistory />}
                        />

                        <Route
                            path="/payroll/advance-salary"
                            element={<AdvanceSalary />}
                        />
                        <Route
                            path="/payroll/my-advance-salary"
                            element={<MyAdvanceSalary />}
                        />
                        <Route
                            path="/payroll/advance-salary/request"
                            element={<AdvanceSalaryRequest />}
                        />
                        <Route
                            path="/payroll/salary-components"
                            element={<SalaryComponents />}
                        />

                        {/* ================= Other ================= */}

                        <Route
                            path="/reports"
                            element={<Reports />}
                        />

                        <Route
                            path="/tickets"
                            element={<Tickets />}
                        />

                        <Route
                            path="/documents"
                            element={<DocumentManagement />}
                        />

                        <Route
                            path="/settings"
                            element={<SettingsDashboard />}
                        />

                        <Route
                            path="/permission-management"
                            element={<PermissionManagement />}
                        />

                        <Route
                            path="/approvals"
                            element={<Approval />}
                        />
                        <Route
                            path="/MyDashboard"
                            element={<MyDashboard />}
                        />
                        <Route
                            path="/reimbursements"
                            element={<ReimbursementDashboard />}
                        />
                        <Route
                            path="/reimbursements/requests"
                            element={<ReimbursementRequest />}
                        />
                                                <Route
                            path="/reimbursements/My"
                            element={<MyReimbursements />}
                        />
{/* ========================================================
    POLICY
======================================================== */}

<Route
    path="/policy"
    element={<Policy />}
/>

<Route
    path="/policy-management"
    element={<PolicyDashboard />}
/>

<Route
    path="/company-policies"
    element={<CompanyPolicy />}
/>

                        </Route>

                    </Route>

                </Route>

            </Route>

        </Routes>
        </Suspense>
        </RouteErrorBoundary>

    );
}

export default AppRoutes;
