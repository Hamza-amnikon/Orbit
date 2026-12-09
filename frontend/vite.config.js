import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const configDir = path.dirname(fileURLToPath(import.meta.url));
const localCertDir = path.join(configDir, "node_modules", ".vite");
const localHttpsKey = path.join(localCertDir, "spark-dev-cert.key");
const localHttpsCert = path.join(localCertDir, "spark-dev-cert.pem");
const localHttps = fs.existsSync(localHttpsKey) && fs.existsSync(localHttpsCert)
  ? {
      key: fs.readFileSync(localHttpsKey),
      cert: fs.readFileSync(localHttpsCert),
    }
  : undefined;

const uatApiPorts = {
  approval: 7128,
  employee: 7002,
  leave: 7206,
  onboarding: 5126,
  policy: 7112,
  attendance: 7136,
  document: 7256,
  event: 7234,
  payroll: 5111,
  permission: 7146,
  reimbursement: 7282,
  shift: 7292,
  role: 7249,
  location: 7281,
  hierarchy: 7283,
  employeeType: 7084,
  designation: 7241,
  department: 7240,
  employeeSync: 7205,
  auth: 7278,
  advanceSalary: 5125,
};

const uatApiProxy = Object.fromEntries(
  Object.entries(uatApiPorts).map(([service, port]) => {
    const prefix = `/services/${service}`;
    return [
      `^${prefix}(?:/|$)`,
      {
        target: `http://localhost:${port}`,
        changeOrigin: true,
        rewrite: (path) => path.slice(prefix.length) || "/",
      },
    ];
  }),
);

// The OIDC callback and the follow-up /api/auth/me redirect use root paths.
// Keep them on the same origin as the frontend so the browser never visits
// the Auth API's development port during sign-in.
const authCallbackProxy = {
  target: `https://localhost:${uatApiPorts.auth}`,
  changeOrigin: false,
  secure: false,
};

uatApiProxy["^/services/auth(?:/|$)"] = {
  ...authCallbackProxy,
  rewrite: (path) => path.slice("/services/auth".length) || "/",
};
uatApiProxy["^/signin-oidc(?:/|$)"] = authCallbackProxy;
uatApiProxy["^/api/auth(?:/|$)"] = authCallbackProxy;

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
    https: localHttps,
    proxy: uatApiProxy,
  },
}));