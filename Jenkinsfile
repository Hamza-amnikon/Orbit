pipeline {
    agent {
        node {
            label 'windows-dotnet-build-v2'
            customWorkspace 'C:/JenkinsAgent-v2/workspace/Spark-Frontend-Main'
        }
    }
    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        quietPeriod(10)
        timestamps()
        timeout(time: 90, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '20', artifactNumToKeepStr: '5'))
    }
    triggers {
        githubPush()
        pollSCM('* * * * *')
    }
    stages {
        stage('Checkout main') {
            steps {
                checkout([$class: 'GitSCM',
                    branches: [[name: '*/main']],
                    extensions: [[$class: 'CloneOption', shallow: true, depth: 1, noTags: true, honorRefspec: true, timeout: 10]],
                    userRemoteConfigs: [[url: 'https://github.com/Hamza-amnikon/Orbit.git', refspec: '+refs/heads/main:refs/remotes/origin/main']]
                ])
                bat 'git rev-parse HEAD'
                bat 'node --version && npm --version'
            }
        }
        stage('Reuse dependency cache') {
            steps {
                bat 'powershell.exe -NoProfile -NonInteractive -File frontend/scripts/Restore-CiDependencyCache.ps1'
            }
        }
        stage('Locked dependencies and audit') {
            steps {
                dir('frontend') {
                    timeout(time: 60, unit: 'MINUTES') {
                        bat 'powershell.exe -NoProfile -NonInteractive -File scripts/Install-CiDependencies.ps1'
                    }
                }
            }
        }
        stage('Lint and tests') {
            steps {
                dir('frontend') {
                    bat 'npm run lint'
                    bat 'node --test src/utils/payrollCycle.test.js src/Admin/AttendanceManagement/regularizationWindow.test.js src/utils/shiftAssignments.test.js src/Admin/Leave/LeaveRequests/leaveReason.test.js src/Admin/AttendanceManagement/holidayEvents.test.js src/Admin/Approvals/attendanceApprovalScope.test.js src/Admin/AttendanceManagement/liveElapsedTime.test.js'
                }
            }
        }
        stage('Build release') {
            steps {
                withCredentials([string(credentialsId: 'orbit-frontend-env', variable: 'FRONTEND_ENV')]) {
                    writeFile(file: 'frontend/.env', text: env.FRONTEND_ENV.replace('\\n', '\r\n') + '\r\n', encoding: 'UTF-8')
                    dir('frontend') {
                        timeout(time: 10, unit: 'MINUTES') { bat 'npm run build' }
                        bat 'node scripts/Verify-LockedDependencies.cjs --write-cache-stamp'
                    }
                }
            }
            post {
                always { bat 'if exist frontend\\.env del /f /q frontend\\.env' }
            }
        }
        stage('Archive verified release') {
            steps {
                archiveArtifacts(artifacts: 'frontend/dist/**,frontend/npm-audit.json', fingerprint: true)
            }
        }
        stage('Validate IIS target') {
            steps {
                bat 'powershell.exe -NoProfile -NonInteractive -File frontend/scripts/Deploy-IisFrontend.ps1 -ValidateOnly'
            }
        }
        stage('Deploy and verify production') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    bat 'powershell.exe -NoProfile -NonInteractive -File frontend/scripts/Deploy-IisFrontend.ps1'
                }
            }
        }
    }
    post {
        success { echo 'SPARK frontend main release deployed and public entry point verified.' }
    }
}
