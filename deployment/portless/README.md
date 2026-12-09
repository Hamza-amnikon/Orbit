# SPARK production gateway rollout

Prepared on 8 Dec 2026. ARR was installed and proxying enabled on 9 Dec 2026. No production gateway routes or frontend switch have been applied.

## Current production layout

- Frontend: IIS `Default Web Site`, `C:\inetpub\wwwroot\spark`, HTTPS `spark.amnikontechnologies.com:443` on `SWVMNVMPRDSPK01`.
- API services: separate IIS sites at `https://sparkapi.amnikontechnologies.com:<port>` on the same server.
- Existing `web.config` has a `React SPA Routes` fallback rule. Gateway rules must run before it.
- URL Rewrite and ARR are installed; ARR proxying is enabled at server level. The SPARK site still has only its React SPA fallback rule.
- An IIS configuration backup named `spark-portless-20261208-231126` exists. A temporary copy of the site `web.config` was removed from the public site folder.

## Prepared source changes

- `New-SparkGatewayWebConfig.ps1` creates a **new** `web.config` from the current site file with 21 API routes, the OIDC callback route, and the auth continuation route. It never overwrites its source.
- `.github/workflows/spark-frontend-cicd.yml` uses `/services/...` only when repository variable `SPARK_PORTLESS_GATEWAY_ENABLED` equals `true`. Its default remains the existing port-based deployment.
- `AuthService.API/Program.cs` in the backend worktree has trusted forwarded-host and forwarded-proto support. Set `Gateway__TrustedProxyIp` to the actual IIS proxy peer address (expected `172.31.3.2`; verify from a proxied request). Local build passed.

## Execution sequence for the maintenance window

1. Confirm the installed ARR module and enabled proxy setting are still present. On 9 Dec, the Microsoft-signed ARR installer returned exit code 0, IIS reported `ApplicationRequestRouting`, and the SPARK site and Auth health endpoint both returned HTTP 200.
2. Allow `HTTP_X_FORWARDED_HOST` and `HTTP_X_FORWARDED_PROTO` as URL Rewrite server variables at server level before applying the generated site configuration.
3. Generate a candidate file from a fresh copy of `C:\inetpub\wwwroot\spark\web.config`:

   ```powershell
   .\New-SparkGatewayWebConfig.ps1 -SourceWebConfig .\current.web.config -OutputWebConfig .\candidate.web.config
   ```

   Check that the 23 gateway rules precede `React SPA Routes`. Back up the live file, apply the candidate, and request each `/services/<service>/swagger/v1/swagger.json` through the public HTTPS domain. Compare with its direct API response before switching the frontend.
4. Deploy AuthService with the forwarded-header change and set `Gateway__TrustedProxyIp` to the verified proxy peer address. Test that the OIDC login challenge generates `https://spark.amnikontechnologies.com/signin-oidc` without a port.
5. Add that exact HTTPS **Web** redirect URI to the SPARK Microsoft Entra app registration. Preserve existing redirect URIs. Complete a browser sign-in and sign-out test through the public domain.
6. Set GitHub repository variable `SPARK_PORTLESS_GATEWAY_ENABLED=true`, then run the Spark frontend deployment workflow. The workflow will compile all 21 API bases as `/services/...`.
7. Verify dashboard, approvals, documents, attendance, leave, payroll, and profile photo. Inspect browser Network for calls to `sparkapi.amnikontechnologies.com:<port>`; there should be none.

## Rollback

Set `SPARK_PORTLESS_GATEWAY_ENABLED=false` and redeploy the previous frontend build if the new UI cannot reach the gateway. Restore the backed-up site `web.config` if proxy rules fail. Keep the old direct API ports available until the new flow is verified.

Do not turn off the direct API bindings before the login and application checks pass. Never log or commit the `FRONTEND_ENV` secret or AuthService credentials.
