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

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5174,
    strictPort: true,
    https: localHttps,
    proxy: uatApiProxy,
  },
});
