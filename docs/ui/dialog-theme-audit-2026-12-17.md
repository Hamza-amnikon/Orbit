# SPARK dialog visual audit — 17 December 2026

All 66 inventoried dialog/overlay definitions were rendered from the actual frontend JSX and visually inspected locally in dark mode. This is a presentation audit, not a production workflow or API test. The temporary harness supplied labelled sample data and replaced mutation callbacks; it did not read or update employee records.

## Sizing

- Confirmations: 480px maximum.
- Forms: 720px maximum.
- Details: 960px maximum.
- Tables and document previews: 1200px maximum.
- Onboarding reminders: 600px maximum.
- All widths shrink to the viewport; mobile margins, headers, actions and scrolling use shared rules.

## Verification

- Desktop: every dialog inspected; all 66 checked for expected width, horizontal overflow and dark-on-dark text after fixes. No remaining failures in those checks.
- Long content: attendance details/deletion, shift assignment/edit/details, designations, leave policies, leave application, policy upload and reimbursement review were scrolled and inspected.
- Additional states: approval/rejection, approval metadata, shared prompt/confirm/alert, salary component edit, onboarding/policy reminders and PDF previews.
- Validation/error states inspected for payroll, bank export, policy upload, advance requests, shared prompts and password recovery.
- Mobile (390×844): representative attendance forms/deletion, employee edit, department form, leave policy/approval, payroll history and reimbursement form inspected. Select popover, native date/time icons, focus and disabled text checked.
- Light-mode regression: department form, my leave details, payroll history and reimbursement form inspected.
- Build and lint results are recorded with the delivery. Existing lint warnings are outside this presentation change.

## Checklist

| # | Dialog | Source | Result |
|---|---|---|---|
| 1 | Approval decision | [Source](../../frontend/src/Admin/Approvals/Approval.jsx) | Visually checked |
| 2 | Approval notification | [Source](../../frontend/src/Admin/Approvals/Approval.jsx) | Visually checked |
| 3 | Add attendance | [Source](../../frontend/src/Admin/AttendanceManagement/AttendanceLogs/AddAttendanceDialog.jsx) | Visually checked |
| 4 | Attendance details | [Source](../../frontend/src/Admin/AttendanceManagement/AttendanceLogs/AttendanceDetailsDialog.jsx) | Visually checked |
| 5 | Delete attendance | [Source](../../frontend/src/Admin/AttendanceManagement/AttendanceLogs/DeleteAttendanceDialog.jsx) | Visually checked |
| 6 | Edit attendance | [Source](../../frontend/src/Admin/AttendanceManagement/AttendanceLogs/EditAttendanceDialog.jsx) | Visually checked |
| 7 | Delete holiday/event | [Source](../../frontend/src/Admin/AttendanceManagement/Holiday/Holiday.jsx) | Visually checked |
| 8 | Holiday/event form | [Source](../../frontend/src/Admin/AttendanceManagement/Holiday/HolidayEventForm.jsx) | Visually checked |
| 9 | Attendance correction | [Source](../../frontend/src/Admin/AttendanceManagement/My Attendance/Attendance.jsx) | Visually checked |
| 10 | Assign shift | [Source](../../frontend/src/Admin/AttendanceManagement/ShiftManagement/AssignShiftDialog.jsx) | Visually checked |
| 11 | Delete shift assignment | [Source](../../frontend/src/Admin/AttendanceManagement/ShiftManagement/DeleteShiftAssignmentDialog.jsx) | Visually checked |
| 12 | Edit shift assignment | [Source](../../frontend/src/Admin/AttendanceManagement/ShiftManagement/EditShiftAssignmentDialog.jsx) | Visually checked |
| 13 | Shift details | [Source](../../frontend/src/Admin/AttendanceManagement/ShiftManagement/ShiftDetailsDialog.jsx) | Visually checked |
| 14 | Document preview | [Source](../../frontend/src/Admin/DocumentManagement/DocumentManagement.jsx) | Visually checked |
| 15 | Add department | [Source](../../frontend/src/Admin/Employees/Departments/AddDepartment.jsx) | Visually checked |
| 16 | Delete department | [Source](../../frontend/src/Admin/Employees/Departments/Departments.jsx) | Visually checked |
| 17 | Edit department | [Source](../../frontend/src/Admin/Employees/Departments/EditDepartment.jsx) | Visually checked |
| 18 | Add designation | [Source](../../frontend/src/Admin/Employees/Designations/AddDesignation.jsx) | Visually checked |
| 19 | Delete designation | [Source](../../frontend/src/Admin/Employees/Designations/Designations.jsx) | Visually checked |
| 20 | Edit designation | [Source](../../frontend/src/Admin/Employees/Designations/EditDesignation.jsx) | Visually checked |
| 21 | Edit employee | [Source](../../frontend/src/Admin/Employees/EmployeeManagement/EmployeeEditDialog.jsx) | Visually checked |
| 22 | Delete employee | [Source](../../frontend/src/Admin/Employees/EmployeeManagement/EmployeeList.jsx) | Visually checked |
| 23 | Employee sync notice | [Source](../../frontend/src/Admin/Employees/EmployeeManagement/EmployeeList.jsx) | Visually checked |
| 24 | Add employee type | [Source](../../frontend/src/Admin/Employees/EmployeeType/AddEmployeeType.jsx) | Visually checked |
| 25 | Edit employee type | [Source](../../frontend/src/Admin/Employees/EmployeeType/EditEmployeeType.jsx) | Visually checked |
| 26 | Delete employee type | [Source](../../frontend/src/Admin/Employees/EmployeeType/EmployeeType.jsx) | Visually checked |
| 27 | Add location | [Source](../../frontend/src/Admin/Employees/Locations/AddLocation.jsx) | Visually checked |
| 28 | Edit location | [Source](../../frontend/src/Admin/Employees/Locations/EditLocation.jsx) | Visually checked |
| 29 | Delete location | [Source](../../frontend/src/Admin/Employees/Locations/Locations.jsx) | Visually checked |
| 30 | Assign comp-off | [Source](../../frontend/src/Admin/Leave/CompOff/CompOff.jsx) | Visually checked |
| 31 | Delete leave policy | [Source](../../frontend/src/Admin/Leave/LeavePolicy/LeavePolicy.jsx) | Visually checked |
| 32 | Leave policy form | [Source](../../frontend/src/Admin/Leave/LeavePolicy/LeavePolicyForm.jsx) | Visually checked |
| 33 | Reject leave | [Source](../../frontend/src/Admin/Leave/LeaveRequests/LeaveRequests.jsx) | Visually checked |
| 34 | Approve/partially approve leave | [Source](../../frontend/src/Admin/Leave/LeaveRequests/LeaveRequests.jsx) | Visually checked |
| 35 | Administrative leave details | [Source](../../frontend/src/Admin/Leave/LeaveRequests/LeaveRequests.jsx) | Visually checked |
| 36 | Leave type form | [Source](../../frontend/src/Admin/Leave/LeaveTypes/LeaveTypes.jsx) | Visually checked |
| 37 | Delete leave type | [Source](../../frontend/src/Admin/Leave/LeaveTypes/LeaveTypes.jsx) | Visually checked |
| 38 | Apply/edit my leave | [Source](../../frontend/src/Admin/Leave/MyLeave/Leave/Leave.jsx) | Visually checked |
| 39 | My leave details | [Source](../../frontend/src/Admin/Leave/MyLeave/Leave/Leave.jsx) | Visually checked |
| 40 | Admin salary advance request | [Source](../../frontend/src/Admin/PayrollManagement/AdvanceSalary/AdvanceSalary.jsx) | Visually checked |
| 41 | Advance decision | [Source](../../frontend/src/Admin/PayrollManagement/AdvanceSalary/AdvanceSalary.jsx) | Visually checked |
| 42 | Advance details and repayment history | [Source](../../frontend/src/Admin/PayrollManagement/AdvanceSalary/AdvanceSalary.jsx) | Visually checked |
| 43 | My salary advance request | [Source](../../frontend/src/Admin/PayrollManagement/AdvanceSalary/MyAdvanceSalary.jsx) | Visually checked |
| 44 | Employee payroll details | [Source](../../frontend/src/Admin/PayrollManagement/EmployeesPayroll/EmployeesPayroll.jsx) | Visually checked |
| 45 | Delete payroll assignment | [Source](../../frontend/src/Admin/PayrollManagement/EmployeesPayroll/EmployeesPayroll.jsx) | Visually checked |
| 46 | Payroll run details | [Source](../../frontend/src/Admin/PayrollManagement/PayrollHistory/PayrollHistory.jsx) | Visually checked |
| 47 | Run payroll confirmation | [Source](../../frontend/src/Admin/PayrollManagement/PayrollProcess/PayrollProcess.jsx) | Visually checked |
| 48 | Bank salary export | [Source](../../frontend/src/Admin/PayrollManagement/PayrollProcess/PayrollProcess.jsx) | Visually checked |
| 49 | Deactivate payroll template | [Source](../../frontend/src/Admin/PayrollManagement/PayslipTemplates/PayslipTemplates.jsx) | Visually checked |
| 50 | Salary component form | [Source](../../frontend/src/Admin/PayrollManagement/SalaryComponents/SalaryComponents.jsx) | Visually checked |
| 51 | Delete salary component | [Source](../../frontend/src/Admin/PayrollManagement/SalaryComponents/SalaryComponents.jsx) | Visually checked |
| 52 | Company policy PDF viewer | [Source](../../frontend/src/Admin/Policy/CompanyPolicy.jsx) | Visually checked |
| 53 | Policy form | [Source](../../frontend/src/Admin/Policy/PolicyForm.jsx) | Visually checked |
| 54 | My reimbursement form | [Source](../../frontend/src/Admin/Reimbursement/MyReimbursement.jsx) | Visually checked |
| 55 | My reimbursement details | [Source](../../frontend/src/Admin/Reimbursement/MyReimbursement.jsx) | Visually checked |
| 56 | Receipt preview | [Source](../../frontend/src/Admin/Reimbursement/MyReimbursement.jsx) | Visually checked |
| 57 | Admin reimbursement form | [Source](../../frontend/src/Admin/Reimbursement/Reimbursement.jsx) | Visually checked |
| 58 | Reimbursement review | [Source](../../frontend/src/Admin/Reimbursement/Reimbursement.jsx) | Visually checked |
| 59 | Delete role | [Source](../../frontend/src/Admin/Roles/Role.jsx) | Visually checked |
| 60 | Payslip onboarding reminder | [Source](../../frontend/src/Admin/Settings/Profile/Docs.jsx) | Visually checked |
| 61 | Cover photo editor | [Source](../../frontend/src/Admin/Settings/Profile/ProfileHeader/ProfileCover.jsx) | Visually checked |
| 62 | Required profile photo prompt | [Source](../../frontend/src/Admin/Settings/Profile/ProfileHeader/ProfileHeader.jsx) | Visually checked |
| 63 | Project assignment | [Source](../../frontend/src/Admin/Settings/Profile/ProfileSkills.jsx) | Visually checked |
| 64 | Shared prompt/confirm/alert | [Source](../../frontend/src/components/ui/ReactPromptProvider.jsx) | Visually checked |
| 65 | Password recovery | [Source](../../frontend/src/pages/Login/components/ForgotPassword.jsx) | Visually checked |
| 66 | Shared onboarding/policy reminder | [Source](../../frontend/src/components/layout/DashboardLayout/DashboardLayout.jsx) | Visually checked |

## Screenshot follow-up
The initial 66-dialog inventory missed the custom Role form and approval-details overlay. Both are now included (68 definitions). Role uses the shared MUI form dialog; approval details uses the shared responsive details width and scrollable body. The Role footer and payroll Ready badges now have explicit dark surfaces. Native date subfields in leave-policy forms have explicit dark-mode text colours, and the policy footer stays visible while content scrolls.

Follow-up visual checks used source JSX with sample fixtures and mutation handlers disabled: Role form/status menu and leave-policy dates, top/bottom scroll positions and footer. These checks do not establish that every production workflow or employee record was exercised.
