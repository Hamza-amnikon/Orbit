# SPARK frontend production pipeline

Create a Pipeline job using **Pipeline script from SCM**:

- Repository: https://github.com/Hamza-amnikon/Orbit.git
- Branch: */main
- Script path: Jenkinsfile
- Lightweight checkout: enabled
- Agent: windows-dotnet-build-v2
- Global secret-text credential: orbit-frontend-env

The Jenkinsfile enables the GitHub push trigger and polls main every minute.
Polling provides automatic deployment while Jenkins is reachable only on the
private network. An existing reachable GitHub webhook can trigger it immediately.
Pushes to Hamza or other branches do not deploy.

The fixed workspace is C:/JenkinsAgent-v2/workspace/Spark-Frontend-Main.
Keep its verified dependency cache between builds. Install and audit run
sequentially; dependency versions, the lock file, lint, tests and the production
build must pass before publishing.

The public release is archived in Jenkins. Deployment preserves the server's
web.config, backs up the previous static release, checks copied file hashes and
verifies that the public site references the new entry-point asset. Failure
restores the previous static release. The temporary .env file is removed after
each build; it is never archived.

During replacement, disable the old SPARK job before enabling this job. Wait for
its active build to finish. The first fresh build moves only node_modules from the old Spark-Frontend@4 workspace under the Jenkins account; later builds use the independent new cache.
Preserve the agent and stored credentials. Old jobs/history can be deleted after
the replacement pipeline has deployed successfully and deletion is confirmed.

Dependency caches are reused only after a successful production build records the lock-file, Node major version and platform fingerprint. Unverified or changed caches get one clean npm ci install; interrupted installs cannot authorize cache reuse.
