import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production SPARK API traffic always uses the same-origin IIS gateway.
// This overrides host/port values in FRONTEND_ENV for Jenkins and other builds.
const productionApiBases = {
  VITE_APPROVAL_API_BASE_URL: "/services/approval",
  VITE_ATTENDANCE_API_BASE_URL: "/services/attendance",
  VITE_AUTH_API_BASE_URL: "/services/auth",
  VITE_DEPARTMENT_API_BASE_URL: "/services/department",
  VITE_DESIGNATION_API_BASE_URL: "/services/designation",
  VITE_DOCUMENT_API_BASE_URL: "/services/document",
  VITE_EMPLOYEE_API_BASE_URL: "/services/employee",
  VITE_EMPLOYEE_SYNC_API_BASE_URL: "/services/employeeSync",
  VITE_EMPLOYEE_TYPE_API_BASE_URL: "/services/employeeType",
  VITE_EVENT_API_BASE_URL: "/services/event",
  VITE_HIERARCHY_API_BASE_URL: "/services/hierarchy",
  VITE_LEAVE_API_BASE_URL: "/services/leave",
  VITE_LOCATION_API_BASE_URL: "/services/location",
  VITE_ONBOARDING_API_URL: "/services/onboarding",
  VITE_PAYROLL_API_BASE_URL: "/services/payroll",
  VITE_PERMISSION_API_BASE_URL: "/services/permission",
  VITE_POLICY_API_BASE_URL: "/services/policy",
  VITE_REIMBURSEMENT_API_BASE_URL: "/services/reimbursement",
  VITE_ROLE_API_BASE_URL: "/services/role",
  VITE_ROLE_API_URL: "/services/role/api/Role",
  VITE_SHIFT_API_BASE_URL: "/services/shift",
  VITE_ADVANCE_SALARY_API_BASE_URL: "/services/advanceSalary",
};

const productionApiDefines = Object.fromEntries(
  Object.entries(productionApiBases).map(([key, value]) => [
    `import.meta.env.${key}`,
    JSON.stringify(value),
  ]),
);

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: mode === "production" ? productionApiDefines : {},
  server: {
    port: 5174,
    strictPort: true,
  },
}));