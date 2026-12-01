import { MuiButtonMigration, MuiInputMigration, MuiTableBodyMigration, MuiTableCellMigration, MuiTableHeadMigration, MuiTableMigration, MuiTableRowMigration } from "../../components/ui/MuiCompat.jsx";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getPermissions,
  getRolePermissions,
  assignRolePermission,
  removeRolePermission,
} from "../Services/PermissionService";

import EmployeeService from "../AttendanceManagement/services/EmployeeService";

import { getRoles } from "../Roles/roleApi";

import "./Permissions.css";
import { menu } from "../../components/layout/Sidebar/Sidebar";
import { Box as MuiLayoutBox, Typography as MuiText } from "@mui/material";
/*
|--------------------------------------------------------------------------
| Permissions Page
|--------------------------------------------------------------------------
|
| Real APIs:
|
| Employee API
|   GET /api/Employee
|
| Role API
|   GET /api/Role
|
| Permission API
|   GET /api/Permission
|
| RolePermission API
|   GET    /api/RolePermission/role/{roleId}
|   POST   /api/RolePermission
|   DELETE /api/RolePermission/role/{roleId}/permission/{permissionId}
|
|--------------------------------------------------------------------------
*/

const ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "export",
];

/* ==========================================================================
   Helpers
========================================================================== */

const firstValue = (object, keys, fallback = "") => {
  if (!object) return fallback;

  for (const key of keys) {
    if (
      object[key] !== undefined &&
      object[key] !== null &&
      object[key] !== ""
    ) {
      return object[key];
    }
  }

  return fallback;
};

const getId = (item) => {
  if (!item) return null;

  return firstValue(
    item,
    [
      "id",
      "Id",
      "ID",
      "roleId",
      "RoleId",
      "permissionId",
      "PermissionId",
    ],
    null,
  );
};

const getRoleName = (role) => {
  return String(
    firstValue(
      role,
      [
        "name",
        "Name",
        "roleName",
        "RoleName",
        "role",
        "Role",
        "title",
        "Title",
      ],
      "Unnamed Role",
    ),
  );
};

// ----------------------------------------------------------
// DEFAULT PERMISSIONS FOR ALL ROLES
// ----------------------------------------------------------
// Main Sidebar pages are identified from the actual Sidebar `menu`.
// Only the main Sidebar page gets View by default.
// Child/detail pages do NOT become default permissions.
//
// Every My / personal page gets ALL permissions by default and its Login radio
// is selected for its module.
// ----------------------------------------------------------

const normalizePermissionValue = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");

// These are the ONLY main Sidebar modules that receive the default
// View permission for every role.
// Do not add Employee, Approval, Document, Reports, etc. here.
const DEFAULT_SIDEBAR_NAMES = new Set([
  "attendance",
  "leave",
  "payroll",
  "ticket",
  "tickets",
  "policy",
  "reimbursements",
  "settings",
  "dashboard",
]);

const DEFAULT_SIDEBAR_ROUTES = new Set([
  "/attendance",
  "/leave",
  "/payroll",
  "/ticket",
  "/tickets",
  "/policy",
  "/reimbursement",
  "/settings",
  "/dashboard",
]);

const isDefaultSidebarPage = (permission) => {
  if (!permission) return false;

  const permissionPath = normalizePermissionValue(
    getPagePath(permission),
  );

  const permissionPageName = normalizePermissionValue(
    getPageName(permission),
  );

  // ONLY these exact Sidebar pages are defaults for every role.
  return (
    DEFAULT_SIDEBAR_NAMES.has(permissionPageName) ||
    DEFAULT_SIDEBAR_ROUTES.has(permissionPath)
  );
};

// Ticket is available to EVERY role with full access.
// Match Ticket/Tickets by both permission name and route so the
// existing API naming does not matter.
const isTicketPage = (permission) => {
  if (!permission) return false;

  const pageName = normalizePermissionValue(getPageName(permission));
  const moduleName = normalizePermissionValue(getModuleName(permission));
  const pagePath = normalizePermissionValue(getPagePath(permission));

  return (
    pageName === "ticket" ||
    pageName === "tickets" ||
    moduleName === "ticket" ||
    moduleName === "tickets" ||
    pagePath === "/ticket" ||
    pagePath === "/tickets"
  );
};

// Company Policy is available to EVERY role with full access.
// Only the Company Policy page gets this special treatment; other
// policy-related pages keep their existing permission behavior.
const isCompanyPolicyPage = (permission) => {
  if (!permission) return false;

  const pageName = normalizePermissionValue(getPageName(permission));
  const moduleName = normalizePermissionValue(getModuleName(permission));
  const pagePath = normalizePermissionValue(getPagePath(permission));

  // IMPORTANT: The Company Policies row is /company-policies.
  // Do NOT match /policy because that is a separate Policy page.
  return (
    pageName === "company policy" ||
    pageName === "company policies" ||
    pageName === "companypolicy" ||
    pageName === "companypolicies" ||
    pagePath === "/company-policy" ||
    pagePath === "/company-policies" ||
    (moduleName === "policy" &&
      (pageName === "company policy" ||
        pageName === "company policies" ||
        pageName === "companypolicy" ||
        pageName === "companypolicies"))
  );
};

const getFullAccessActions = () => ({
  view: true,
  create: true,
  edit: true,
  delete: true,
  approve: true,
  export: true,
});

// Every personal/self-service page gets its own default login radio.
// Company Policies is also the default radio for the Policy module.
// Examples: My Dashboard, My Attendance, My Leave, My Payroll, etc.
const isDefaultLoginPage = (permission) => {
  return isPersonalPage(permission) || isCompanyPolicyPage(permission);
};

const getDefaultPermissionActions = (permission) => {
  if (!permission) return null;

  // Ticket/Tickets: full access for EVERY role.
  if (isTicketPage(permission)) {
    return getFullAccessActions();
  }

  // Company Policy: full access for EVERY role.
  if (isCompanyPolicyPage(permission)) {
    return getFullAccessActions();
  }

  // My / personal pages:
  // ALL actions ON by default.
  if (isDefaultLoginPage(permission)) {
    return getFullAccessActions();
  }

  // Main Sidebar pages:
  // View ON, all other actions OFF.
  if (isDefaultSidebarPage(permission)) {
    return {
      view: true,
      create: false,
      edit: false,
      delete: false,
      approve: false,
      export: false,
    };
  }

  return null;
};

const getPermissionName = (permission) => {
  return String(
    firstValue(
      permission,
      [
        "name",
        "Name",
        "permissionName",
        "PermissionName",
        "displayName",
        "DisplayName",
        "title",
        "Title",
        "code",
        "Code",
      ],
      "Permission",
    ),
  );
};

const getModuleName = (permission) => {
  return String(
    firstValue(
      permission,
      [
        "module",
        "Module",
        "moduleName",
        "ModuleName",
        "group",
        "Group",
        "category",
        "Category",
      ],
      "HRMS",
    ),
  );
};

const getPageName = (permission) => {
  return String(
    firstValue(
      permission,
      [
        "page",
        "Page",
        "pageName",
        "PageName",
        "resource",
        "Resource",
        "resourceName",
        "ResourceName",
      ],
      getPermissionName(permission),
    ),
  );
};
const getPagePath = (permission) => {
  return String(
    firstValue(
      permission,
      [
        "path",
        "Path",
        "route",
        "Route",
        "url",
        "Url",
        "pageUrl",
        "PageUrl",
      ],
      "",
    ),
  );
};

// ----------------------------------------------------------
// Detect personal / self-service pages dynamically
// Checks BOTH page name and route, case-insensitively.
// ----------------------------------------------------------

const isMyLabel = (value) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  return (
    normalized === "mydashboard" ||
    normalized.startsWith("my")
  );
};

const getMenuItemPath = (item) =>
  normalizePermissionValue(
    firstValue(
      item,
      [
        "permissionPath",
        "PermissionPath",
        "path",
        "Path",
        "route",
        "Route",
        "url",
        "Url",
      ],
      "",
    ),
  );

const getMenuItemName = (item) =>
  String(
    firstValue(
      item,
      [
        "pageName",
        "PageName",
        "label",
        "Label",
        "name",
        "Name",
        "title",
        "Title",
      ],
      "",
    ),
  )
    .trim()
    .toLowerCase();

const getMenuChildren = (item) => {
  if (!item) return [];

  const children = [
    item.children,
    item.Children,
    item.items,
    item.Items,
    item.subItems,
    item.SubItems,
    item.menuItems,
    item.MenuItems,
  ];

  return children.find(Array.isArray) || [];
};

const isPersonalMenuItem = (item) => {
  if (!item) return false;

  const name = getMenuItemName(item);
  const path = getMenuItemPath(item);

  return (
    isMyLabel(name) ||
    path === "/my" ||
    path.startsWith("/my/") ||
    path.startsWith("/my-") ||
    path.startsWith("/my_")
  );
};

const isPersonalPage = (permission) => {
  if (!permission) return false;

  const pageName = getPageName(permission)
    .trim()
    .toLowerCase();

  const moduleName = getModuleName(permission)
    .trim()
    .toLowerCase();

  const route = getPagePath(permission)
    .trim()
    .toLowerCase();

  // 1. Direct My-page naming.
  const personalPageName =
    isMyLabel(pageName) ||
    isMyLabel(moduleName);

  // 2. Direct My-page route.
  const personalRoute = route
    .split("/")
    .filter(Boolean)
    .some(
      (segment) =>
        segment === "my" ||
        segment === "mydashboard" ||
        segment.startsWith("my-") ||
        segment.startsWith("my_") ||
        segment.startsWith("my"),
    );

  // 3. Important: some permission records use a normal route/name
  // such as /attendance or Attendance, while the Sidebar displays
  // that page as "My Attendance". Match the actual Sidebar menu so
  // My Attendance / My Payroll / My Leave are detected without
  // changing normal Attendance / Payroll / Leave permissions.
  const personalMenuMatch =
    Array.isArray(menu) &&
    menu.some((item) => {
      if (!isPersonalMenuItem(item)) return false;

      const menuPath = getMenuItemPath(item);
      const menuName = getMenuItemName(item);

      return (
        (menuPath && route && menuPath === route) ||
        (menuName && pageName === menuName) ||
        (menuName && isMyLabel(menuName) &&
          pageName === menuName.replace(/^my[\s_-]*/i, "").trim())
      );
    });

  return personalPageName || personalRoute || personalMenuMatch;
};

// ----------------------------------------------------------
// Resolve the default landing page from the existing Sidebar menu.
// The first menu item is the application's default landing page.
// No role ID, page name, or route is hardcoded here.
// ----------------------------------------------------------

const getDefaultLandingPermission = (permissionList) => {
  if (!Array.isArray(permissionList) || permissionList.length === 0) {
    return null;
  }

  const defaultMenuItem = Array.isArray(menu) ? menu[0] : null;

  if (!defaultMenuItem) {
    return null;
  }

  const menuPermissionPath = String(
    firstValue(
      defaultMenuItem,
      [
        "permissionPath",
        "PermissionPath",
        "path",
        "Path",
        "route",
        "Route",
        "url",
        "Url",
      ],
      "",
    ),
  )
    .trim()
    .toLowerCase();

  const menuPageName = String(
    firstValue(
      defaultMenuItem,
      [
        "pageName",
        "PageName",
        "label",
        "Label",
        "name",
        "Name",
        "title",
        "Title",
      ],
      "",
    ),
  )
    .trim()
    .toLowerCase();

  return (
    permissionList.find((permission) => {
      const permissionPath = getPagePath(permission)
        .trim()
        .toLowerCase();

      const permissionPageName = getPageName(permission)
        .trim()
        .toLowerCase();

      // The default landing page must match the Sidebar item itself.
      // Do not use startsWith() here. Dashboard uses "/" in the
      // Sidebar while the permission route can be "/dashboard";
      // the exact page-name match handles that case safely.
      const pathMatches =
        menuPermissionPath &&
        permissionPath === menuPermissionPath;

      const pageNameMatches =
        menuPageName &&
        permissionPageName === menuPageName;

      return pathMatches || pageNameMatches;
    }) || null
  );
};

const isDefaultLandingPermission = (permission, permissionList) => {
  if (!permission) return false;

  const defaultPermission = getDefaultLandingPermission(permissionList);

  return (
    defaultPermission &&
    isSameId(getId(defaultPermission), getId(permission))
  );
};

const getDefaultMainPermissions = (permissionList) => {
  if (!Array.isArray(permissionList) || !Array.isArray(menu)) return [];

  const defaultMenuItems = menu.filter(
    (item) => item.defaultPermission === true
  );

  return permissionList.filter((permission) => {
    const permissionPath = getPagePath(permission).trim().toLowerCase();
    const permissionPageName = getPageName(permission).trim().toLowerCase();

    return defaultMenuItems.some((menuItem) => {
      const menuPath = String(
        firstValue(
          menuItem,
          ['permissionPath','PermissionPath','path','Path','route','Route','url','Url'],
          ''
        )
      ).trim().toLowerCase();

      const menuPageName = String(
        firstValue(
          menuItem,
          ['pageName','PageName','label','Label','name','Name','title','Title'],
          ''
        )
      ).trim().toLowerCase();

      // IMPORTANT:
      // A default permission must be the EXACT main Sidebar page.
      //
      // Example:
      // /employees        -> Employees        (default)
      // /employees/add    -> Add Employee     (not default)
      // /employees/list   -> Employee List    (not default)
      //
      // Do not use startsWith() here because that would mark
      // every child page under the module as a default page.
      const pathMatches =
        menuPath &&
        permissionPath === menuPath;

      const pageNameMatches =
        menuPageName &&
        permissionPageName === menuPageName;

      return pathMatches || pageNameMatches;
    });
  });
};

const isDefaultMainPermission = (permission, permissionList) => {
  if (!permission) return false;

  const defaultPermissions = getDefaultMainPermissions(permissionList);

  return defaultPermissions.some((defaultPermission) =>
    isSameId(getId(defaultPermission), getId(permission))
  );
};

const getAction = (permission) => {
  const value = firstValue(
    permission,
    [
      "action",
      "Action",
      "permissionType",
      "PermissionType",
      "type",
      "Type",
    ],
    "",
  );

  return String(value).toLowerCase();
};

const normalizeArray = (response) => {
  if (Array.isArray(response)) return response;

  if (response?.data && Array.isArray(response.data)) {
    return response.data;
  }

  if (response?.items && Array.isArray(response.items)) {
    return response.items;
  }

  if (response?.result && Array.isArray(response.result)) {
    return response.result;
  }

  return [];
};

const normalizeId = (id) => {
  if (id === undefined || id === null) return "";

  return String(id);
};

const toBoolean = (value) => {
  return (
    value === true ||
    value === "true" ||
    value === 1 ||
    value === "1"
  );
};

const isSameId = (a, b) => {
  return normalizeId(a) === normalizeId(b);
};

/* ==========================================================================
   Icons
========================================================================== */

const ShieldIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-svg-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M12 3 20 6v5c0 5.5-3.4 8.8-8 10-4.6-1.2-8-4.5-8-10V6l8-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

const UsersIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-svg-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const LockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-svg-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <rect x="4" y="10" width="16" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </svg>
);

const UserRoleIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-svg-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c.7-4 3.3-6 8-6s7.3 2 8 6" />
  </svg>
);

const PlusIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-small-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-small-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4-4" />
  </svg>
);

const BackIcon = () => (
  <svg viewBox="0 0 24 24" className="permission-small-icon" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m14 18-6-6 6-6M8 12h12" />
  </svg>
);

const SaveIcon = () => (
  <svg viewBox="0 0 24 24" className="permission-small-icon" fill="none" stroke="currentColor" strokeWidth="1.9">
    <path d="M5 3h12l4 4v14H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
    <path d="M7 3v6h10V3M8 21v-8h9v8" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="permission-clear-icon" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m18 6-12 12M6 6l12 12" />
  </svg>
);

const RefreshIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="permission-small-icon"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 5v4h4" />
    <path d="M4 13a8.1 8.1 0 0 0 15.5 2M20 19v-4h-4" />
  </svg>
);

const ChevronIcon = ({ open }) => (
  <svg
    viewBox="0 0 24 24"
    className={`permission-chevron ${open ? "open" : ""}`}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="m7 10 5 5 5-5" />
  </svg>
);

/* ==========================================================================
   Component
========================================================================== */

export default function Permissions() {
  const navigate = useNavigate();
  const [roles, setRoles] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [permissions, setPermissions] = useState([]);

  const [selectedRole, setSelectedRole] = useState(() => {
  const savedRoleId = localStorage.getItem("permissionSelectedRoleId");
  return savedRoleId ? { id: savedRoleId } : null;
});

  const [rolePermissions, setRolePermissions] = useState([]);

  const [selectedPermissions, setSelectedPermissions] = useState(
    new Set(),
  );

  const [permissionActions, setPermissionActions] = useState({});

  const [loginPages, setLoginPages] = useState({});

  const [expandedModules, setExpandedModules] = useState(new Set());

  const [roleSearch, setRoleSearch] = useState("");
  const [pageSearch, setPageSearch] = useState("");
  const [openPermissionId, setOpenPermissionId] = useState(null);

  const [activeTab, setActiveTab] = useState("roles");

  // User Permissions (read-only, inherited from the employee's role)
  const [userSearch, setUserSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedUserPermissions, setSelectedUserPermissions] = useState([]);
  const [loadingUserPermissions, setLoadingUserPermissions] = useState(false);

  const [loading, setLoading] = useState(true);

  const [loadingRolePermissions, setLoadingRolePermissions] =
    useState(false);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [successMessage, setSuccessMessage] = useState("");

  /* ========================================================================
     Find module for a permission ID
  ======================================================================== */

  const getModuleForPermissionId = (permissionId) => {
    const permission = permissions.find((item) =>
      isSameId(getId(item), permissionId),
    );

    return permission
      ? getModuleName(permission)
      : "HRMS";
  };

  /* ========================================================================
     Load initial data
  ======================================================================== */

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        rolesResponse,
        employeeResponse,
        permissionResponse,
      ] = await Promise.all([
        getRoles(),
        EmployeeService.getAllEmployees(),
        getPermissions(),
      ]);

      const rolesData = normalizeArray(rolesResponse);
      const employeeData = normalizeArray(employeeResponse);
      const permissionData = normalizeArray(permissionResponse);

      setRoles(rolesData);
      setEmployees(employeeData);
      setPermissions(permissionData);

      /*
      |--------------------------------------------------------------------------
      | Automatically select first role
      |--------------------------------------------------------------------------
      */

      if (rolesData.length > 0) {
        const savedRoleId = localStorage.getItem(
          "permissionSelectedRoleId",
        );

        const savedRole = savedRoleId
          ? rolesData.find((role) =>
              isSameId(
                getId(role),
                savedRoleId,
              ),
            )
          : null;

        const roleToSelect = savedRole || rolesData[0];

        setSelectedRole(roleToSelect);

        // Remember the default role when nothing was saved yet.
        if (!savedRole) {
          const defaultRoleId = getId(roleToSelect);

          if (
            defaultRoleId !== null &&
            defaultRoleId !== undefined
          ) {
            localStorage.setItem(
              "permissionSelectedRoleId",
              String(defaultRoleId),
            );
          }
        }
      } else {
        setSelectedRole(null);
        localStorage.removeItem(
          "permissionSelectedRoleId",
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Expand all modules initially
      |--------------------------------------------------------------------------
      */

      const modules = new Set(
        permissionData.map((permission) =>
          getModuleName(permission),
        ),
      );

      setExpandedModules(modules);
    } catch (err) {
      console.error(
        "Permission page load error:",
        err,
      );

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to load permission data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handlePermissionsSynced = () => loadData();
    window.addEventListener("spark:permissions-synced", handlePermissionsSynced);

    return () => {
      window.removeEventListener("spark:permissions-synced", handlePermissionsSynced);
    };
  }, []);

  /* ========================================================================
     Load selected role permissions
  ======================================================================== */

  useEffect(() => {
    const loadRolePermissions = async () => {
      if (!selectedRole) {
        setRolePermissions([]);
        setSelectedPermissions(new Set());
        setPermissionActions({});
        setLoginPages({});
        return;
      }

      const roleId = getId(selectedRole);

      if (!roleId) {
        setRolePermissions([]);
        setSelectedPermissions(new Set());
        setPermissionActions({});
        setLoginPages({});
        return;
      }

      // The old database contains broad/legacy permissions. For each role,
      // the first load after this change must start from the requested
      // defaults. After the user saves once, normal saved permissions are
      // loaded on subsequent refreshes.
      const defaultsInitializedKey =
        `permissionDefaultsInitialized-v4-${normalizeId(roleId)}`;
      const defaultsAlreadyInitialized =
        localStorage.getItem(defaultsInitializedKey) === "true";

      try {
        setLoadingRolePermissions(true);
        setError("");

        const response = await getRolePermissions(roleId);

        const data = normalizeArray(response);

        setRolePermissions(data);

        /*
        |--------------------------------------------------------------------------
        | Store assigned permission IDs
        |--------------------------------------------------------------------------
        */

        const assignedIds = new Set();
        const loadedActions = {};
        const loadedLoginPages = {};

        // Do not hydrate the UI from legacy DB permissions on the first
        // initialization of a role. They will be removed when the user
        // saves the requested default state.
        if (defaultsAlreadyInitialized) {
          data.forEach((item) => {
          const permissionId = firstValue(
            item,
            [
              "permissionId",
              "PermissionId",
              "permissionID",
              "PermissionID",
              "id",
              "Id",
            ],
            null,
          );

          if (
            permissionId === null ||
            permissionId === undefined
          ) {
            return;
          }

          const id = normalizeId(permissionId);

          const isLoginPage = toBoolean(
            item.isLoginPage ??
            item.IsLoginPage ??
            false,
          );

          if (isLoginPage) {
            const moduleName = getModuleForPermissionId(id);
            loadedLoginPages[moduleName] = id;
          }

          const actions = {
            view:
              item.canView ??
              item.CanView ??
              false,

            create:
              item.canCreate ??
              item.CanCreate ??
              false,

            edit:
              item.canEdit ??
              item.CanEdit ??
              false,

            delete:
              item.canDelete ??
              item.CanDelete ??
              false,

            approve:
              item.canApprove ??
              item.CanApprove ??
              false,

            export:
              item.canExport ??
              item.CanExport ??
              false,
          };

          loadedActions[id] = actions;

          if (Object.values(actions).some(Boolean)) {
            assignedIds.add(id);
          }
          });
        }

// ----------------------------------------------------------
// DEFAULT PERMISSIONS FOR ALL ROLES
// ----------------------------------------------------------
// Apply the requested defaults only when this role is being
// initialized for the first time.
//
// After the role has been saved once, the database/API state is
// authoritative. This prevents saved checkbox selections from
// being overwritten on refresh or when the role is loaded again.
// ----------------------------------------------------------

if (!defaultsAlreadyInitialized) {
  permissions.forEach((permission) => {
    const permissionId = getId(permission);

    if (permissionId === null || permissionId === undefined) {
      return;
    }

    const id = normalizeId(permissionId);
    const defaultActions = getDefaultPermissionActions(permission);

    if (defaultActions) {
      loadedActions[id] = {
        ...(loadedActions[id] || {}),
        ...defaultActions,
      };

      assignedIds.add(id);
    }
  });
}

// ----------------------------------------------------------
// DEFAULT LOGIN RADIOS FOR ALL ROLES
// ----------------------------------------------------------
// Every personal/self-service page gets its radio selected.
// Company Policies is also selected by default in the Policy module.
// Examples: My Dashboard, My Attendance, My Leave, My Payroll, etc.
// Other non-personal pages never receive a default login radio.
// ----------------------------------------------------------

// Start from the default personal pages instead of preserving an
// unrelated saved login page. This guarantees the requested state
// after a browser refresh for every role.
// DEFAULT LOGIN RADIOS FOR ALL ROLES
// Apply default login pages ONLY when the role
// has not been initialized/saved yet.

if (!defaultsAlreadyInitialized) {
  permissions.forEach((permission) => {
    if (!isDefaultLoginPage(permission)) {
      return;
    }

    const permissionId = getId(permission);

    if (permissionId === null || permissionId === undefined) {
      return;
    }

    const id = normalizeId(permissionId);
    const moduleName = getModuleName(permission);

    loadedActions[id] = {
      ...(loadedActions[id] || {}),
      view: true,
      create: true,
      edit: true,
      delete: true,
      approve: true,
      export: true,
    };

    assignedIds.add(id);

    if (!loadedLoginPages[moduleName]) {
      loadedLoginPages[moduleName] = id;
    }
  });
}

// ----------------------------------------------------------
// TICKET + COMPANY POLICY ACCESS FOR EVERY ROLE
// ----------------------------------------------------------
// Ticket/Tickets and Company Policies are intentionally different from normal modules:
// every role must have View + Create + Edit + Delete + Approve + Export.
// This is applied even when the role already has saved permissions,
// so existing roles are upgraded to the required access too.
permissions.forEach((permission) => {
  if (!isTicketPage(permission) && !isCompanyPolicyPage(permission)) {
    return;
  }

  const permissionId = getId(permission);

  if (permissionId === null || permissionId === undefined) {
    return;
  }

  const id = normalizeId(permissionId);

  loadedActions[id] = {
    ...(loadedActions[id] || {}),
    ...getFullAccessActions(),
  };

  assignedIds.add(id);
});

setPermissionActions(loadedActions);
        setSelectedPermissions(assignedIds);
        setLoginPages(loadedLoginPages);

      } catch (err) {
        console.error(
          "Unable to load role permissions:",
          err,
        );

        setRolePermissions([]);
        setSelectedPermissions(new Set());
        setPermissionActions({});

        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Unable to load permissions for this role.",
        );
      } finally {
        setLoadingRolePermissions(false);
      }
    };

    loadRolePermissions();
}, [selectedRole, permissions]);

  
  /* ========================================================================
     Normalize permission structure
  ======================================================================== */

  const permissionRows = useMemo(() => {
    return permissions.map((permission, index) => {
      const id =
        getId(permission) ??
        firstValue(
          permission,
          [
            "permissionId",
            "PermissionId",
          ],
          `permission-${index}`,
        );

      const module = getModuleName(permission);
      const page = getPageName(permission);
      const path = getPagePath(permission);
      const action = getAction(permission);

      return {
        raw: permission,
        id,
        module,
        page,
        path,
        action,
      };
    });
  }, [permissions]);

  /* ========================================================================
     Group pages by module
  ======================================================================== */

const modules = useMemo(() => {
  const grouped = {};

  permissionRows.forEach((permission) => {
    const moduleName =
      permission.module || "HRMS";

    if (!grouped[moduleName]) {
      grouped[moduleName] = [];
    }

    grouped[moduleName].push(permission);
  });

  const getMenuIndex = (module) => {
    const indexes = module.pages
      .map((page) => page.path?.toLowerCase())
      .filter(Boolean)
      .map((pagePath) => {
        const menuItem = menu.find((item) => {
          const permissionPath =
            item.permissionPath?.toLowerCase();

          return (
            permissionPath &&
            (
              pagePath === permissionPath ||
              pagePath.startsWith(`${permissionPath}/`)
            )
          );
        });

        return menuItem
          ? menu.indexOf(menuItem)
          : 999;
      });

    return indexes.length > 0
      ? Math.min(...indexes)
      : 999;
  };

  return Object.entries(grouped)
    .map(([moduleName, pages]) => ({
      moduleName,
      pages,
    }))
    .sort(
      (a, b) =>
        getMenuIndex(a) -
        getMenuIndex(b)
    );
}, [permissionRows, menu]);

  /* ========================================================================
     Filter roles
  ======================================================================== */

  const filteredRoles = useMemo(() => {
    const search = roleSearch
      .trim()
      .toLowerCase();

    if (!search) return roles;

    return roles.filter((role) =>
      getRoleName(role)
        .toLowerCase()
        .includes(search),
    );
  }, [roles, roleSearch]);

  /* ========================================================================
     Filter pages
  ======================================================================== */

  const filteredModules = useMemo(() => {
    const search = pageSearch
      .trim()
      .toLowerCase();

    if (!search) return modules;

    return modules
      .map((module) => {
        const moduleMatches =
          module.moduleName
            .toLowerCase()
            .includes(search);

        const pages = module.pages.filter(
          (page) => {
            return (
              page.page
                .toLowerCase()
                .includes(search) ||
              page.path
                .toLowerCase()
                .includes(search)
            );
          },
        );

        if (moduleMatches) {
          return module;
        }

        if (pages.length > 0) {
          return {
            ...module,
            pages,
          };
        }

        return null;
      })
      .filter(Boolean);
  }, [modules, pageSearch]);

  /* ========================================================================
     Stats
  ======================================================================== */

  const totalRoles = roles.length;

  const totalUsers = employees.length;

  const totalPermissions = permissions.length;

  /* ========================================================================
     Permission matching
  ======================================================================== */

  const hasPermission = (permissionId) => {
    return selectedPermissions.has(
      normalizeId(permissionId),
    );
  };

  /*
  |--------------------------------------------------------------------------
  | Some APIs represent a permission as:
  |
  | Employees.View
  | Employees.Create
  |
  | Other APIs return:
  |
  | page = Employees
  | action = View
  |
  | We support both.
  |--------------------------------------------------------------------------
  */

  const findPermissionForAction = (
    page,
    action,
  ) => {
    const normalizedAction =
      action.toLowerCase();

    return page.find((permission) => {
      if (
        permission.action &&
        permission.action === normalizedAction
      ) {
        return true;
      }

      const combined =
        `${permission.page}.${permission.action}`.toLowerCase();

      const permissionName =
        getPermissionName(
          permission.raw,
        ).toLowerCase();

      return (
        permissionName.includes(
          `.${normalizedAction}`,
        ) ||
        permissionName.includes(
          ` ${normalizedAction}`,
        ) ||
        combined.endsWith(
          `.${normalizedAction}`,
        )
      );
    });
  };

  /* ========================================================================
     Toggle one permission
  ======================================================================== */

  const togglePermission = (
    permission,
    action = "view",
  ) => {
    if (!permission?.id) return;

    const permissionId = normalizeId(permission.id);

    setPermissionActions((previous) => {
      const current =
        previous[permissionId] ||
        getDefaultPermissionActions(permission.raw) || {
          view: false,
          create: false,
          edit: false,
          delete: false,
          approve: false,
          export: false,
        };

      const updated = {
        ...current,
        [action]: !Boolean(current[action]),
      };

      const hasAnyAction =
        Object.values(updated).some(Boolean);

      setSelectedPermissions((selectedPrevious) => {
        const next = new Set(selectedPrevious);

        if (hasAnyAction) {
          next.add(permissionId);
        } else {
          next.delete(permissionId);
        }

        return next;
      });

      // Login radio is intentionally NOT changed here.
      // Permission checkboxes and login radios are independent.

      return {
        ...previous,
        [permissionId]: updated,
      };
    });
  };

  /* ========================================================================
     Permission action helpers
  ======================================================================== */

  const getEffectivePermissionActions = (permission) => {
    if (!permission?.id) {
      return {
        view: false,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        export: false,
      };
    }

    const permissionId = normalizeId(permission.id);

    /*
     * If this permission already has local state, use that state.
     * This is important so the existing Manage / checkbox UI continues
     * to work after the user changes a permission.
     */
    if (
      Object.prototype.hasOwnProperty.call(
        permissionActions,
        permissionId,
      )
    ) {
      const savedActions = permissionActions[permissionId] || {};

      return {
        view: Boolean(savedActions.view),
        create: Boolean(savedActions.create),
        edit: Boolean(savedActions.edit),
        delete: Boolean(savedActions.delete),
        approve: Boolean(savedActions.approve),
        export: Boolean(savedActions.export),
      };
    }

    /*
     * No saved/local state:
     * apply only the requested defaults.
     */
    const defaultActions = getDefaultPermissionActions(
      permission.raw,
    );

    if (defaultActions) {
      return {
        ...defaultActions,
      };
    }

    return {
      view: false,
      create: false,
      edit: false,
      delete: false,
      approve: false,
      export: false,
    };
  };

  /* ========================================================================
     Toggle page ALL permissions
  ======================================================================== */

  const togglePageAll = (permission) => {
    if (!permission?.id) return;

    const permissionId = normalizeId(permission.id);
    const currentActions =
      getEffectivePermissionActions(permission);

    const pageAllSelected = ACTIONS.every(
      (action) => Boolean(currentActions[action]),
    );

    const shouldSelectAll = !pageAllSelected;

    // Checking ALL gives all six actions.
    // Unchecking ALL restores only the required default for this page:
    // Sidebar/My page = View only; every other page = no permissions.
    const updatedActions = shouldSelectAll
      ? {
          view: true,
          create: true,
          edit: true,
          delete: true,
          approve: true,
          export: true,
        }
      : (
          getDefaultPermissionActions(permission.raw) || {
            view: false,
            create: false,
            edit: false,
            delete: false,
            approve: false,
            export: false,
          }
        );

    setPermissionActions((previous) => ({
      ...previous,
      [permissionId]: updatedActions,
    }));

    setSelectedPermissions((previous) => {
      const next = new Set(previous);

      if (Object.values(updatedActions).some(Boolean)) {
        next.add(permissionId);
      } else {
        next.delete(permissionId);
      }

      return next;
    });

    // Do NOT clear loginPages here.
    // The login radio is independent from page permissions.
  };

  /* ========================================================================
     Toggle page action panel
  ======================================================================== */

  const togglePermissionActionPanel = (permission) => {
    if (!permission?.id) return;

    const permissionId = normalizeId(permission.id);

    setOpenPermissionId((previous) =>
      previous === permissionId ? null : permissionId,
    );
  };

  /* ========================================================================
     Toggle module ALL permissions
  ======================================================================== */

  const toggleModule = (module) => {
    const pages = module.pages.filter(
      (page) =>
        page.id !== null &&
        page.id !== undefined &&
        page.id !== "",
    );

    if (pages.length === 0) return;

    const moduleAllSelected = pages.every((page) => {
      const actions =
        getEffectivePermissionActions(page);

      return ACTIONS.every(
        (action) => Boolean(actions[action]),
      );
    });

    const shouldSelectAll = !moduleAllSelected;

    setPermissionActions((previous) => {
      const next = {
        ...previous,
      };

      pages.forEach((page) => {
        const id = normalizeId(page.id);

        next[id] = shouldSelectAll
          ? {
              view: true,
              create: true,
              edit: true,
              delete: true,
              approve: true,
              export: true,
            }
          : (
              getDefaultPermissionActions(page.raw) || {
                view: false,
                create: false,
                edit: false,
                delete: false,
                approve: false,
                export: false,
              }
            );
      });

      return next;
    });

    setSelectedPermissions((previous) => {
      const next = new Set(previous);

      pages.forEach((page) => {
        const id = normalizeId(page.id);

        const defaultActions =
          getDefaultPermissionActions(page.raw);

        const shouldRemainSelected =
          shouldSelectAll ||
          Boolean(defaultActions && Object.values(defaultActions).some(Boolean));

        if (shouldRemainSelected) {
          next.add(id);
        } else {
          next.delete(id);
        }
      });

      return next;
    });

    // Do NOT clear loginPages.
    // Module ALL controls permissions only.
  };

  /* ========================================================================
     Toggle all permissions
  ======================================================================== */

  const allPermissionIds = useMemo(() => {
    return permissionRows
      .map((permission) => permission.id)
      .filter(
        (id) =>
          id !== null &&
          id !== undefined &&
          id !== "",
      )
      .map(normalizeId);
  }, [permissionRows]);

  const allSelected =
    allPermissionIds.length > 0 &&
    allPermissionIds.every((id) =>
      selectedPermissions.has(id),
    );

  const toggleAll = () => {
    const shouldSelectAll = !allSelected;

    setPermissionActions((previous) => {
      const next = {
        ...previous,
      };

      allPermissionIds.forEach((id) => {
        if (shouldSelectAll) {
          next[id] = {
            view: true,
            create: true,
            edit: true,
            delete: true,
            approve: true,
            export: true,
          };
          return;
        }

        const permission = permissionRows.find(
          (item) => normalizeId(item.id) === id,
        );

        next[id] =
          getDefaultPermissionActions(permission?.raw) || {
            view: false,
            create: false,
            edit: false,
            delete: false,
            approve: false,
            export: false,
          };
      });

      return next;
    });

    if (shouldSelectAll) {
      setSelectedPermissions(new Set(allPermissionIds));
    } else {
      // IMPORTANT:
      // Unchecking Select All resets to the required defaults only.
      const defaultIds = new Set();

      permissionRows.forEach((permission) => {
        if (!permission?.id) return;

        const defaultActions =
          getDefaultPermissionActions(permission.raw);

        if (
          defaultActions &&
          Object.values(defaultActions).some(Boolean)
        ) {
          defaultIds.add(normalizeId(permission.id));
        }
      });

      setSelectedPermissions(defaultIds);
    }

    // Do NOT clear loginPages.
    // Select All controls permissions only.
  };

  /* ========================================================================
     Expand / collapse module
  ======================================================================== */

  const toggleModuleExpanded = (
    moduleName,
  ) => {
    setExpandedModules((previous) => {
      const next = new Set(previous);

      if (next.has(moduleName)) {
        next.delete(moduleName);
      } else {
        next.add(moduleName);
      }

      return next;
    });
  };

  /* ========================================================================
     Select role
  ======================================================================== */

const handleRoleSelect = (role) => {
  setSelectedRole(role);

  const roleId = getId(role);

  if (roleId !== null && roleId !== undefined) {
    localStorage.setItem(
      "permissionSelectedRoleId",
      String(roleId)
    );
  }

  setSuccessMessage("");
  setError("");
};


const selectLoginPage = (permission) => {
  if (!permission?.id) return;

  const permissionId = normalizeId(permission.id);
  const moduleName =
    getModuleName(permission.raw || permission) || "HRMS";

  setError("");

  // Select login radio
  setLoginPages((previous) => ({
    ...previous,
    [moduleName]: permissionId,
  }));

  // Login page must automatically have View permission
  setPermissionActions((previous) => ({
    ...previous,
    [permissionId]: {
      ...(previous[permissionId] || {}),
      view: true,
      create: Boolean(previous[permissionId]?.create),
      edit: Boolean(previous[permissionId]?.edit),
      delete: Boolean(previous[permissionId]?.delete),
      approve: Boolean(previous[permissionId]?.approve),
      export: Boolean(previous[permissionId]?.export),
    },
  }));

  // Mark permission as selected
  setSelectedPermissions((previous) => {
    const next = new Set(previous);
    next.add(permissionId);
    return next;
  });
};
  /* ========================================================================
     Save permissions
  ======================================================================== */

  const savePermissions = async () => {
    if (!selectedRole) {
      setError(
        "Please select a role first.",
      );
      return;
    }

    const roleId = getId(selectedRole);

    if (!roleId) {
      setError(
        "Selected role does not have a valid ID.",
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccessMessage("");

      const existingMap = {};

      rolePermissions.forEach((item) => {
        const permissionId = firstValue(
          item,
          [
            "permissionId",
            "PermissionId",
            "permissionID",
            "PermissionID",
            "id",
            "Id",
          ],
          null,
        );

        if (
          permissionId !== null &&
          permissionId !== undefined
        ) {
          existingMap[
            normalizeId(permissionId)
          ] = item;
        }
      });

      /*
      |--------------------------------------------------------------------------
      | Save every page with its six action permissions
      |--------------------------------------------------------------------------
      */

      for (const permission of permissionRows) {
        if (
          permission.id === null ||
          permission.id === undefined ||
          permission.id === ""
        ) {
          continue;
        }

        const permissionId =
          normalizeId(permission.id);

        const savedActions =
          permissionActions[permissionId];

        const defaultActions =
          getDefaultPermissionActions(
            permission.raw,
          );

        /*
         * Local state is authoritative when the user has changed
         * the permission. Otherwise use the default state.
         */
        const actions =
          savedActions ||
          defaultActions || {
            view: false,
            create: false,
            edit: false,
            delete: false,
            approve: false,
            export: false,
          };

        const hasAnyAction =
          Object.values(actions).some(
            Boolean,
          );

        const existing =
          existingMap[permissionId];

        /*
        |--------------------------------------------------------------------------
        | Remove permission when all actions are unchecked
        |--------------------------------------------------------------------------
        */

        if (!hasAnyAction) {
          if (existing) {
            await removeRolePermission(
              roleId,
              permissionId,
            );
          }

          continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Create or update permission
        |--------------------------------------------------------------------------
        */

        const moduleName =
          getModuleName(permission.raw || permission) || "HRMS";

        const isLoginPage = isSameId(
          loginPages[moduleName],
          permissionId,
        );

        console.log("LOGIN DEBUG:", {
          moduleName,
          loginPages,
          permissionId,
          isLoginPage,
        });

        await assignRolePermission({
          roleId: roleId,
          permissionId: permissionId,
          canView: Boolean(
            actions.view,
          ),
          canCreate: Boolean(
            actions.create,
          ),
          canEdit: Boolean(
            actions.edit,
          ),
          canDelete: Boolean(
            actions.delete,
          ),
          canApprove: Boolean(
            actions.approve,
          ),
          canExport: Boolean(
            actions.export,
          ),
          isLoginPage: isLoginPage,
        });
      }

      /*
      |--------------------------------------------------------------------------
      | Reload role permissions
      |--------------------------------------------------------------------------
      */

      const updatedResponse =
        await getRolePermissions(
          roleId,
        );

      const updatedData =
        normalizeArray(
          updatedResponse,
        );

      setRolePermissions(
        updatedData,
      );

      const updatedActions = {};
      const updatedIds = new Set();
      const updatedLoginPages = {};

      updatedData.forEach((item) => {
        const permissionId =
          firstValue(
            item,
            [
              "permissionId",
              "PermissionId",
              "permissionID",
              "PermissionID",
              "id",
              "Id",
            ],
            null,
          );

        if (
          permissionId === null ||
          permissionId === undefined
        ) {
          return;
        }

        const id =
          normalizeId(permissionId);

        const isLoginPage = toBoolean(
          item.isLoginPage ??
          item.IsLoginPage ??
          false,
        );

        if (isLoginPage) {
          const moduleName = getModuleForPermissionId(id);
          updatedLoginPages[moduleName] = id;
        }

        const actions = {
          view:
            item.canView ??
            item.CanView ??
            false,

          create:
            item.canCreate ??
            item.CanCreate ??
            false,

          edit:
            item.canEdit ??
            item.CanEdit ??
            false,

          delete:
            item.canDelete ??
            item.CanDelete ??
            false,

          approve:
            item.canApprove ??
            item.CanApprove ??
            false,

          export:
            item.canExport ??
            item.CanExport ??
            false,
        };

        updatedActions[id] =
          actions;

        if (
          Object.values(actions).some(
            Boolean,
          )
        ) {
          updatedIds.add(id);
        }
      });

      // The API response is authoritative after Save.
      // Do NOT re-apply default permissions here because doing so
      // overwrites the user's saved checkbox selections.
      //
      // Personal-page/login-page defaults are also not re-applied here.
      // The IsLoginPage value returned by the API is used above.
      // This keeps the saved role configuration exactly as persisted.

      setPermissionActions(
        updatedActions,
      );

      setSelectedPermissions(
        updatedIds,
      );

      setLoginPages(
        updatedLoginPages,
      );

      // From this point onward, this role is initialized and the
      // saved permissions returned by the API are authoritative.
      localStorage.setItem(
        `permissionDefaultsInitialized-v4-${normalizeId(roleId)}`,
        "true",
      );

      setSuccessMessage(
        `Permissions saved for ${getRoleName(
          selectedRole,
        )}.`,
      );
    } catch (err) {
      console.error(
        "Save permissions error:",
        err,
      );

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to save permissions.",
      );
    } finally {
      setSaving(false);
    }
  };

  /* ========================================================================
     Cancel changes
  ======================================================================== */

  const cancelChanges = () => {
    const roleId = selectedRole ? getId(selectedRole) : null;
    const defaultsAlreadyInitialized = roleId
      ? localStorage.getItem(
          `permissionDefaultsInitialized-v4-${normalizeId(roleId)}`,
        ) === "true"
      : false;

    // Before the role is initialized/saved, Cancel must also show the
    // requested defaults instead of resurrecting the old broad DB state.
    if (!defaultsAlreadyInitialized) {
      const defaultIds = new Set();
      const defaultActions = {};
      const defaultLoginPages = {};

      permissions.forEach((permission) => {
        const permissionId = getId(permission);
        if (permissionId === null || permissionId === undefined) return;

        const id = normalizeId(permissionId);
        const actions = getDefaultPermissionActions(permission);

        if (actions) {
          defaultActions[id] = { ...actions };
          defaultIds.add(id);
        }

        if (isDefaultLoginPage(permission)) {
          const moduleName = getModuleName(permission);
          defaultLoginPages[moduleName] = id;
        }
      });

      setPermissionActions(defaultActions);
      setSelectedPermissions(defaultIds);
      setLoginPages(defaultLoginPages);
      setSuccessMessage("");
      setError("");
      return;
    }

    const assignedIds = new Set();
    const restoredActions = {};
    const restoredLoginPages = {};

    rolePermissions.forEach((item) => {
      const permissionId =
        firstValue(
          item,
          [
            "permissionId",
            "PermissionId",
            "permissionID",
            "PermissionID",
            "id",
            "Id",
          ],
          null,
        );

      if (
        permissionId === null ||
        permissionId === undefined
      ) {
        return;
      }

      const id =
        normalizeId(permissionId);

      const isLoginPage = toBoolean(
        item.isLoginPage ??
        item.IsLoginPage ??
        false,
      );

      if (isLoginPage) {
        const moduleName = getModuleForPermissionId(id);
        restoredLoginPages[moduleName] = id;
      }

      const actions = {
        view:
          item.canView ??
          item.CanView ??
          false,

        create:
          item.canCreate ??
          item.CanCreate ??
          false,

        edit:
          item.canEdit ??
          item.CanEdit ??
          false,

        delete:
          item.canDelete ??
          item.CanDelete ??
          false,

        approve:
          item.canApprove ??
          item.CanApprove ??
          false,

        export:
          item.canExport ??
          item.CanExport ??
          false,
      };

      restoredActions[id] =
        actions;

      if (
        Object.values(actions).some(
          Boolean,
        )
      ) {
        assignedIds.add(id);
      }
    });

    // Keep the same default permissions on Cancel.
    permissions.forEach((permission) => {
      const defaultActions = getDefaultPermissionActions(
        permission,
      );

      if (!defaultActions) return;

      const id = normalizeId(getId(permission));

      restoredActions[id] = {
        ...(restoredActions[id] || {}),
        ...defaultActions,
      };

      assignedIds.add(id);
    });

    // Restore the requested default radio state on Cancel as well.
    // Every My-* / personal page gets its module's radio selected.
    Object.keys(restoredLoginPages).forEach((moduleName) => {
      delete restoredLoginPages[moduleName];
    });

    permissions.forEach((permission) => {
      if (!isDefaultLoginPage(permission)) {
        return;
      }

      const permissionId = getId(permission);

      if (permissionId === null || permissionId === undefined) {
        return;
      }

      const id = normalizeId(permissionId);
      const moduleName = getModuleName(permission);

      restoredActions[id] = {
        ...(restoredActions[id] || {}),
        view: true,
        create: true,
        edit: true,
        delete: true,
        approve: true,
        export: true,
      };

      assignedIds.add(id);

      if (!restoredLoginPages[moduleName]) {
        restoredLoginPages[moduleName] = id;
      }
    });

    setPermissionActions(
      restoredActions,
    );

    setSelectedPermissions(
      assignedIds,
    );

    setLoginPages(
      restoredLoginPages,
    );

    setSuccessMessage("");
    setError("");
  };

  /* ========================================================================
     USER PERMISSIONS - READ ONLY
     ======================================================================== */

  const getEmployeeId = (employee) =>
    firstValue(employee, ["employeeId", "EmployeeId", "id", "Id"], null);

  const getEmployeeAzureId = (employee) =>
    firstValue(employee, ["azureEmployeeId", "AzureEmployeeId"], "-");

  const getEmployeeName = (employee) =>
    String(
      firstValue(
        employee,
        ["employeeName", "EmployeeName", "name", "Name"],
        "Unnamed Employee",
      ),
    );

  const getEmployeeCode = (employee) =>
    String(firstValue(employee, ["AzureEmployeeId", "AzureEmployeeId"], "-"));

  const getEmployeeEmail = (employee) =>
    String(firstValue(employee, ["email", "Email"], "-"));

  const getEmployeeRoleId = (employee) =>
    firstValue(employee, ["roleId", "RoleId"], null);

  const getRoleForEmployee = (employee) => {
    const roleId = getEmployeeRoleId(employee);
    return roles.find((role) => isSameId(getId(role), roleId)) || null;
  };

  const filteredUsers = useMemo(() => {
    const search = userSearch.trim().toLowerCase();
    if (!search) return employees;

    return employees.filter((employee) => {
      const role = getRoleForEmployee(employee);
      return [
        getEmployeeName(employee),
        getEmployeeAzureId(employee),
        getEmployeeCode(employee),
        getEmployeeEmail(employee),
        getRoleName(role),
      ].some((value) =>
        String(value || "").toLowerCase().includes(search),
      );
    });
  }, [employees, roles, userSearch]);

  const userPermissionRows = useMemo(() => {
    const rolePermissionMap = new Map();

    selectedUserPermissions.forEach((item) => {
      const permissionId = firstValue(
        item,
        [
          "permissionId",
          "PermissionId",
          "permissionID",
          "PermissionID",
          "id",
          "Id",
        ],
        null,
      );

      if (permissionId !== null && permissionId !== undefined) {
        rolePermissionMap.set(normalizeId(permissionId), item);
      }
    });

    return permissionRows.map((permission) => {
      const rolePermission = rolePermissionMap.get(
        normalizeId(permission.id),
      );

      return {
        ...permission,
        view: toBoolean(
          rolePermission?.canView ?? rolePermission?.CanView ?? false,
        ),
        create: toBoolean(
          rolePermission?.canCreate ?? rolePermission?.CanCreate ?? false,
        ),
        edit: toBoolean(
          rolePermission?.canEdit ?? rolePermission?.CanEdit ?? false,
        ),
        delete: toBoolean(
          rolePermission?.canDelete ?? rolePermission?.CanDelete ?? false,
        ),
        approve: toBoolean(
          rolePermission?.canApprove ?? rolePermission?.CanApprove ?? false,
        ),
        export: toBoolean(
          rolePermission?.canExport ?? rolePermission?.CanExport ?? false,
        ),
      };
    });
  }, [permissionRows, selectedUserPermissions]);

  const userPermissionModules = useMemo(() => {
    const grouped = {};

    userPermissionRows.forEach((permission) => {
      const moduleName = permission.module || "HRMS";
      if (!grouped[moduleName]) grouped[moduleName] = [];
      grouped[moduleName].push(permission);
    });

    return Object.entries(grouped)
      .map(([moduleName, pages]) => ({ moduleName, pages }))
      .sort((a, b) => {
        const aIndex = modules.findIndex(
          (module) => module.moduleName === a.moduleName,
        );
        const bIndex = modules.findIndex(
          (module) => module.moduleName === b.moduleName,
        );
        return (
          (aIndex === -1 ? 999 : aIndex) -
          (bIndex === -1 ? 999 : bIndex)
        );
      });
  }, [userPermissionRows, modules]);

  const userPermissionCount = useMemo(
    () =>
      userPermissionRows.reduce(
        (count, permission) =>
          count +
          ACTIONS.filter((action) => permission[action]).length,
        0,
      ),
    [userPermissionRows],
  );

  const selectUser = async (employee) => {
    setSelectedUser(employee);
    setSelectedUserPermissions([]);
    setError("");
    setSuccessMessage("");

    const roleId = getEmployeeRoleId(employee);

    if (roleId === null || roleId === undefined || roleId === "") {
      return;
    }

    try {
      setLoadingUserPermissions(true);

      const response = await getRolePermissions(roleId);
      setSelectedUserPermissions(normalizeArray(response));
    } catch (err) {
      console.error("Unable to load user role permissions:", err);
      setSelectedUserPermissions([]);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to load permissions for this user's role.",
      );
    } finally {
      setLoadingUserPermissions(false);
    }
  };

  /* ========================================================================
     Refresh
  ======================================================================== */

  const refreshPage = async () => {
    setSuccessMessage("");
    setError("");
    await loadData();
  };

  const goBack = () => {
    // Permissions belongs to Access Control and can also be opened directly
    // from the sidebar. Use its parent management page consistently instead
    // of browser history, which may point back to the dashboard.
    navigate("/employees/roles");
  };

  /* ========================================================================
     Render permission checkbox
  ======================================================================== */

  const renderPermissionCheckbox = (
    permission,
    action,
  ) => {
    if (!permission?.id) {
      return (
        <MuiText className="permission-dash" component="span" variant="inherit">
          —
        </MuiText>
      );
    }

    const permissionId =
      normalizeId(permission.id);

    const actions =
      getEffectivePermissionActions(permission);

    return (
      <MuiInputMigration
        type="checkbox"
        className="permission-checkbox"
        checked={Boolean(
          actions[action],
        )}
        onChange={() =>
          togglePermission(
            permission,
            action,
          )
        }
      />
    );
  };

  /* ========================================================================
     Loading
  ======================================================================== */

  if (loading) {
    return (
      <MuiLayoutBox className="permissions-page" component="div">
        <MuiLayoutBox className="permissions-loading" component="div">
          <MuiLayoutBox className="permissions-spinner"  component="div"/>

          <MuiText component="h3" variant="h6">
            Loading Permissions
          </MuiText>

          <MuiText component="p" variant="body1">
            Loading roles, employees and
            permissions...
          </MuiText>
        </MuiLayoutBox>
      </MuiLayoutBox>
    );
  }

  /* ========================================================================
     Main UI
  ======================================================================== */

  return (
    <MuiLayoutBox className="permissions-page" component="div">

      {/* ================================================================
          PAGE HEADER
      ================================================================ */}

      <MuiLayoutBox className="permissions-header" component="div">

        <MuiLayoutBox className="permissions-title-section" component="div">

          <MuiButtonMigration
            type="button"
            className="permission-back-button"
            onClick={goBack}
            aria-label="Go back"
            title="Go back"
          >
            <BackIcon />
          </MuiButtonMigration>

          <MuiLayoutBox className="permissions-title-icon" component="div">
            <ShieldIcon />
          </MuiLayoutBox>

          <MuiLayoutBox component="div">

            <MuiText component="h1" variant="h4">
              Permissions
            </MuiText>

            <MuiText component="p" variant="body1">
              Manage role-based access to
              pages and actions.
            </MuiText>

            <MuiLayoutBox className="permissions-breadcrumb" component="div">

              <MuiText component="span" variant="inherit">
                Dashboard
              </MuiText>

              <MuiText component="span" variant="inherit">
                ›
              </MuiText>

              <MuiText component="span" variant="inherit">
                Access Control
              </MuiText>

              <MuiText component="span" variant="inherit">
                ›
              </MuiText>

              <MuiText component="strong" variant="inherit">
                Permissions
              </MuiText>

            </MuiLayoutBox>

          </MuiLayoutBox>

        </MuiLayoutBox>

        <MuiLayoutBox className="permissions-header-actions" component="div">

          <MuiButtonMigration
            type="button"
            className="permission-refresh-button"
            onClick={refreshPage}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh permissions"
          >
            <RefreshIcon />
          </MuiButtonMigration>

          <MuiButtonMigration
            type="button"
            className="permission-save-top"
            onClick={savePermissions}
            aria-label={saving ? "Saving permissions" : "Save permissions"}
            disabled={
              !selectedRole ||
              saving
            }
          >
            <SaveIcon />

            {saving
              ? "Saving..."
              : "Save Permissions"}
          </MuiButtonMigration>

        </MuiLayoutBox>

      </MuiLayoutBox>

      {/* ================================================================
          ERROR / SUCCESS
      ================================================================ */}

      {error && (
        <MuiLayoutBox className="permission-alert permission-alert-error" component="div">
          <MuiText component="strong" variant="inherit">
            Error:
          </MuiText>{" "}
          {error}
        </MuiLayoutBox>
      )}

      {successMessage && (
        <MuiLayoutBox className="permission-alert permission-alert-success" component="div">
          {successMessage}
        </MuiLayoutBox>
      )}

      {/* ================================================================
          STAT CARDS
      ================================================================ */}

      <MuiLayoutBox className="permission-stat-grid" component="div">

        <MuiLayoutBox className="permission-stat-card" component="div">

          <MuiLayoutBox className="permission-stat-icon blue" component="div">
            <ShieldIcon />
          </MuiLayoutBox>

          <MuiLayoutBox className="permission-stat-content" component="div">

            <MuiText component="span" variant="inherit">
              Total Roles
            </MuiText>

            <MuiText component="strong" variant="inherit">
              {totalRoles}
            </MuiText>

            <MuiText component="small" variant="caption">
              Active roles in system
            </MuiText>

          </MuiLayoutBox>

        </MuiLayoutBox>

        <MuiLayoutBox className="permission-stat-card" component="div">

          <MuiLayoutBox className="permission-stat-icon green" component="div">
            <UsersIcon />
          </MuiLayoutBox>

          <MuiLayoutBox className="permission-stat-content" component="div">

            <MuiText component="span" variant="inherit">
              Total Users
            </MuiText>

            <MuiText component="strong" variant="inherit">
              {totalUsers}
            </MuiText>

            <MuiText component="small" variant="caption">
              Users with assigned roles
            </MuiText>

          </MuiLayoutBox>

        </MuiLayoutBox>

        <MuiLayoutBox className="permission-stat-card" component="div">

          <MuiLayoutBox className="permission-stat-icon purple" component="div">
            <LockIcon />
          </MuiLayoutBox>

          <MuiLayoutBox className="permission-stat-content" component="div">

            <MuiText component="span" variant="inherit">
              Total Permissions
            </MuiText>

            <MuiText component="strong" variant="inherit">
              {totalPermissions}
            </MuiText>

            <MuiText component="small" variant="caption">
              System permissions
            </MuiText>

          </MuiLayoutBox>

        </MuiLayoutBox>

      </MuiLayoutBox>

      {/* ================================================================
          TABS
      ================================================================ */}

      <MuiLayoutBox className="permission-tabs" component="div">

        <MuiButtonMigration
          type="button"
          className={
            activeTab === "roles"
              ? "permission-tab active"
              : "permission-tab"
          }
          onClick={() =>
            setActiveTab("roles")
          }
        >
          <ShieldIcon />

          Role Permissions
        </MuiButtonMigration>

        <MuiButtonMigration
          type="button"
          className={
            activeTab === "users"
              ? "permission-tab active"
              : "permission-tab"
          }
          onClick={() =>
            setActiveTab("users")
          }
        >
          <UsersIcon />

          User Permissions
        </MuiButtonMigration>

      </MuiLayoutBox>

      {/* ================================================================
          USER PERMISSIONS TAB
      ================================================================ */}

      {activeTab === "users" && (
        <MuiLayoutBox className="permission-user-layout" component="div">

          <MuiLayoutBox className="permission-user-panel" component="aside">
            <MuiLayoutBox className="permission-user-panel-header" component="div">
              <MuiLayoutBox component="div">
                <MuiText component="h2" variant="h5">Users</MuiText>
                <MuiText component="p" variant="body1">{employees.length} employees</MuiText>
              </MuiLayoutBox>
              <MuiText className="permission-user-count" component="span" variant="inherit">
                {filteredUsers.length}
              </MuiText>
            </MuiLayoutBox>

            <MuiLayoutBox className="permission-user-search" component="div">
              <SearchIcon />
              <MuiInputMigration
                type="text"
                placeholder="Search users..."
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
              />
              {userSearch && <button type="button" className="permission-search-clear" aria-label="Clear user search" onClick={() => setUserSearch("")}><CloseIcon /></button>}
            </MuiLayoutBox>

            <MuiLayoutBox className="permission-user-list" component="div">
              {filteredUsers.length === 0 ? (
                <MuiLayoutBox className="permission-user-no-data" component="div">
                  No employees found.
                </MuiLayoutBox>
              ) : (
                filteredUsers.map((employee) => {
                  const role = getRoleForEmployee(employee);
                  const employeeId = getEmployeeId(employee);
                  const isSelected =
                    selectedUser &&
                    isSameId(getEmployeeId(selectedUser), employeeId);

                  return (
                    <MuiButtonMigration
                      key={employeeId ?? getEmployeeAzureId(employee)}
                      type="button"
                      className={
                        isSelected
                          ? "permission-user-item selected"
                          : "permission-user-item"
                      }
                      onClick={() => selectUser(employee)}
                    >
                      <MuiLayoutBox className="permission-user-avatar" component="div">
                        {getEmployeeName(employee).charAt(0).toUpperCase()}
                      </MuiLayoutBox>

                      <MuiLayoutBox className="permission-user-info" component="div">
                        <MuiText component="strong" variant="inherit">{getEmployeeName(employee)}</MuiText>
                        <MuiText component="span" variant="inherit">
                          Azure ID: {getEmployeeAzureId(employee)}
                        </MuiText>
                        <MuiText component="small" variant="caption">{getRoleName(role)}</MuiText>
                      </MuiLayoutBox>
                    </MuiButtonMigration>
                  );
                })
              )}
            </MuiLayoutBox>
          </MuiLayoutBox>

          <MuiLayoutBox className="permission-user-content" component="section">
            {!selectedUser ? (
              <MuiLayoutBox className="permission-user-empty" component="div">
                <MuiLayoutBox className="permission-user-empty-icon" component="div">
                  <UsersIcon />
                </MuiLayoutBox>
                <MuiText component="h3" variant="h6">Select an employee</MuiText>
                <MuiText component="p" variant="body1">
                  Select an employee from the list to view the permissions
                  inherited from their role.
                </MuiText>
              </MuiLayoutBox>
            ) : (
              <>
                <MuiLayoutBox className="permission-user-detail-header" component="div">
                  <MuiLayoutBox className="permission-user-detail-main" component="div">
                    <MuiLayoutBox className="permission-user-detail-avatar" component="div">
                      {getEmployeeName(selectedUser).charAt(0).toUpperCase()}
                    </MuiLayoutBox>

                    <MuiLayoutBox className="permission-user-detail-info" component="div">
                      <MuiLayoutBox className="permission-user-detail-title-row" component="div">
                        <MuiText component="h2" variant="h5">{getEmployeeName(selectedUser)}</MuiText>
                      </MuiLayoutBox>

                      <MuiLayoutBox className="permission-user-meta" component="div">
                        <MuiLayoutBox className="permission-user-meta-item" component="div">
                          <MuiText component="span" variant="inherit">Employee ID</MuiText>
                          <MuiText component="strong" variant="inherit">{getEmployeeAzureId(selectedUser)}</MuiText>
                        </MuiLayoutBox>


                        <MuiLayoutBox className="permission-user-meta-item permission-user-meta-email" component="div">
                          <MuiText component="span" variant="inherit">Email</MuiText>
                          <MuiText component="strong" variant="inherit">{getEmployeeEmail(selectedUser)}</MuiText>
                        </MuiLayoutBox>
                      </MuiLayoutBox>
                    </MuiLayoutBox>
                  </MuiLayoutBox>

                  <MuiLayoutBox className="permission-user-role-card" component="div">
                    <MuiLayoutBox className="permission-user-role-icon" component="div">
                      <UserRoleIcon />
                    </MuiLayoutBox>

                    <MuiLayoutBox className="permission-user-role-content" component="div">
                      <MuiText component="span" variant="inherit">ROLE</MuiText>
                      <MuiText component="strong" variant="inherit">
                        {getRoleName(getRoleForEmployee(selectedUser))}
                      </MuiText>
                    </MuiLayoutBox>
                  </MuiLayoutBox>
                </MuiLayoutBox>

                <MuiLayoutBox className="permission-user-summary" component="div">
                  <MuiLayoutBox component="div">
                    <MuiText component="strong" variant="inherit">{userPermissionCount}</MuiText>
                    <MuiText component="span" variant="inherit">Granted actions</MuiText>
                  </MuiLayoutBox>
                  <MuiLayoutBox component="div">
                    <MuiText component="strong" variant="inherit">
                      {
                        userPermissionRows.filter(
                          (permission) => permission.view,
                        ).length
                      }
                    </MuiText>
                    <MuiText component="span" variant="inherit">Viewable pages</MuiText>
                  </MuiLayoutBox>
                  <MuiLayoutBox component="div">
                    <MuiText component="strong" variant="inherit">{userPermissionModules.length}</MuiText>
                    <MuiText component="span" variant="inherit">Modules</MuiText>
                  </MuiLayoutBox>
                </MuiLayoutBox>

                {loadingUserPermissions ? (
                  <MuiLayoutBox className="permission-user-loading" component="div">
                    Loading permissions...
                  </MuiLayoutBox>
                ) : (
                  <MuiLayoutBox className="permission-user-table-section" component="div">
                    <MuiLayoutBox className="permission-user-table-header" component="div">
                      <MuiLayoutBox component="div">
                        <MuiText component="h3" variant="h6">Access Permissions</MuiText>
                        <MuiText component="p" variant="body1">Permissions inherited from the selected employee's role.</MuiText>
                      </MuiLayoutBox>
                      <MuiText className="permission-user-table-status" component="span" variant="inherit">
                        <MuiText className="permission-user-status-dot" component="span" variant="inherit"></MuiText>
                        Read only
                      </MuiText>
                    </MuiLayoutBox>

                    <MuiLayoutBox className="permission-user-table-wrapper" component="div">
                      <MuiTableMigration className="permission-user-table">
                      <MuiTableHeadMigration>
                        <MuiTableRowMigration>
                          <MuiTableCellMigration>PAGE</MuiTableCellMigration>
                          <MuiTableCellMigration>VIEW</MuiTableCellMigration>
                          <MuiTableCellMigration>CREATE</MuiTableCellMigration>
                          <MuiTableCellMigration>EDIT</MuiTableCellMigration>
                          <MuiTableCellMigration>DELETE</MuiTableCellMigration>
                          <MuiTableCellMigration>APPROVE</MuiTableCellMigration>
                          <MuiTableCellMigration>EXPORT</MuiTableCellMigration>
                        </MuiTableRowMigration>
                      </MuiTableHeadMigration>

                      <MuiTableBodyMigration>
                        {userPermissionModules.map((module) => (
                          <React.Fragment key={module.moduleName}>
                            <MuiTableRowMigration className="permission-user-module-row">
                              <MuiTableCellMigration colSpan="7">
                                <MuiText component="strong" variant="inherit">{module.moduleName}</MuiText>
                                <MuiText component="span" variant="inherit">{module.pages.length} pages</MuiText>
                              </MuiTableCellMigration>
                            </MuiTableRowMigration>

                            {module.pages.map((permission) => (
                              <MuiTableRowMigration
                                key={normalizeId(permission.id)}
                                className="permission-user-page-row"
                              >
                                <MuiTableCellMigration>
                                  <MuiLayoutBox component="div">
                                    <MuiText component="strong" variant="inherit">{permission.page}</MuiText>
                                    {permission.path && (
                                      <MuiText component="span" variant="inherit">{permission.path}</MuiText>
                                    )}
                                  </MuiLayoutBox>
                                </MuiTableCellMigration>

                                {ACTIONS.map((action) => (
                                  <MuiTableCellMigration key={action}>
                                    
{permission[action] ? (
  <MuiText className="permission-user-check" component="span" variant="inherit">
    ✓
  </MuiText>
) : (
  <MuiText className="permission-user-cross" component="span" variant="inherit">
    ✕
  </MuiText>
)}

                                  </MuiTableCellMigration>
                                ))}

                              </MuiTableRowMigration>
                            ))}
                          </React.Fragment>
                        ))}
                      </MuiTableBodyMigration>
                      </MuiTableMigration>
                    </MuiLayoutBox>
                  </MuiLayoutBox>
                )}

                <MuiLayoutBox className="permission-user-readonly-note" component="div">
                  <LockIcon />
                  <MuiText component="span" variant="inherit">
                    Permissions are inherited from the employee's role and
                    are read-only here. To change access, update the role in{" "}
                    <MuiText component="strong" variant="inherit">Role Permissions</MuiText>.
                  </MuiText>
                </MuiLayoutBox>
              </>
            )}
          </MuiLayoutBox>

        </MuiLayoutBox>
      )}

      {/* ================================================================
          ROLE PERMISSIONS TAB
      ================================================================ */}

      {activeTab === "roles" && (
        <MuiLayoutBox className="permission-management-layout" component="div">

          {/* ============================================================
              LEFT ROLE PANEL
          ============================================================ */}

          <MuiLayoutBox className="permission-role-panel" component="aside">

            <MuiLayoutBox className="permission-role-panel-header" component="div">

              <MuiText component="h2" variant="h5">
                Roles
              </MuiText>

            </MuiLayoutBox>

            <MuiLayoutBox className="permission-role-search" component="div">

              <SearchIcon />

              <MuiInputMigration
                type="text"
                placeholder="Search roles..."
                value={roleSearch}
                onChange={(event) =>
                  setRoleSearch(
                    event.target.value,
                  )
                }
              />
              {roleSearch && <button type="button" className="permission-search-clear" aria-label="Clear role search" onClick={() => setRoleSearch("")}><CloseIcon /></button>}

            </MuiLayoutBox>

            <MuiLayoutBox className="permission-role-list" component="div">

              {filteredRoles.length === 0 && (
                <MuiLayoutBox className="permission-no-data" component="div">
                  No roles found.
                </MuiLayoutBox>
              )}

              {filteredRoles.map(
                (role, index) => {

                  const roleId =
                    getId(role);

                  const selected =
                    selectedRole &&
                    isSameId(
                      getId(
                        selectedRole,
                      ),
                      roleId,
                    );

                  return (
                    <MuiButtonMigration
                      type="button"
                      key={
                        roleId ??
                        `role-${index}`
                      }
                      className={
                        selected
                          ? "permission-role-item selected"
                          : "permission-role-item"
                      }
                      onClick={() =>
                        handleRoleSelect(
                          role,
                        )
                      }
                    >

                      <MuiLayoutBox className="permission-role-avatar" component="div">
                        <UserRoleIcon />
                      </MuiLayoutBox>

                      <MuiLayoutBox className="permission-role-info" component="div">

                        <MuiText component="strong" variant="inherit">
                          {getRoleName(
                            role,
                          )}
                        </MuiText>

                        <MuiText component="span" variant="inherit">

                          {firstValue(
                            role,
                            [
                              "userCount",
                              "UserCount",
                              "usersCount",
                              "UsersCount",
                              "employeeCount",
                              "EmployeeCount",
                            ],
                            "",
                          )
                            ? `${firstValue(
                                role,
                                [
                                  "userCount",
                                  "UserCount",
                                  "usersCount",
                                  "UsersCount",
                                  "employeeCount",
                                  "EmployeeCount",
                                ],
                                0,
                              )} Users`
                            : "Role"}

                        </MuiText>

                      </MuiLayoutBox>

                    </MuiButtonMigration>
                  );
                },
              )}

            </MuiLayoutBox>

          </MuiLayoutBox>

          {/* ============================================================
              RIGHT PERMISSION PANEL
          ============================================================ */}

          <MuiLayoutBox className="permission-content-panel" component="section">

            <MuiLayoutBox className="permission-content-header" component="div">

              <MuiLayoutBox component="div">

                <MuiText component="h2" variant="h5">

                  Permissions for{" "}

                  <MuiText component="span" variant="inherit">
                    {selectedRole
                      ? getRoleName(
                          selectedRole,
                        )
                      : "Select a Role"}
                  </MuiText>

                </MuiText>

                <MuiText component="p" variant="body1">
                  Manage what this role can
                  access and modify.
                </MuiText>

              </MuiLayoutBox>

              <MuiLayoutBox className="permission-select-all" component="label">

                <MuiText component="span" variant="inherit">
                  Select All
                </MuiText>

                <MuiInputMigration
                  type="checkbox"
                  className="permission-checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  disabled={
                    !selectedRole ||
                    allPermissionIds.length ===
                      0
                  }
                />

              </MuiLayoutBox>

            </MuiLayoutBox>

            <MuiLayoutBox className="permission-page-search" component="div">

              <SearchIcon />

              <MuiInputMigration
                type="text"
                placeholder="Search pages..."
                value={pageSearch}
                onChange={(event) =>
                  setPageSearch(
                    event.target.value,
                  )
                }
              />
              {pageSearch && <button type="button" className="permission-search-clear" aria-label="Clear page search" onClick={() => setPageSearch("")}><CloseIcon /></button>}

            </MuiLayoutBox>

            {loadingRolePermissions && (
              <MuiLayoutBox className="permission-loading-role" component="div">
                Loading role permissions...
              </MuiLayoutBox>
            )}

            {/* ========================================================
                PERMISSION LIST
            ======================================================== */}

            <MuiLayoutBox className="permission-table-wrapper permission-modern-wrapper" component="div">

              <MuiTableMigration className="permission-table permission-modern-table">

                <MuiTableHeadMigration>

                  <MuiTableRowMigration>

                    <MuiTableCellMigration className="permission-page-column">
                      PAGE
                    </MuiTableCellMigration>

                    <MuiTableCellMigration className="permission-login-column">
                      LOGIN
                    </MuiTableCellMigration>

                    <MuiTableCellMigration className="permission-access-column">
                      ACCESS
                    </MuiTableCellMigration>

                    <MuiTableCellMigration className="permission-actions-column">
                      ACTIONS
                    </MuiTableCellMigration>

                  </MuiTableRowMigration>

                </MuiTableHeadMigration>

                <MuiTableBodyMigration>

                  {filteredModules.length === 0 && (
                    <MuiTableRowMigration>
                      <MuiTableCellMigration
                        colSpan="4"
                        className="permission-no-pages"
                      >
                        No permissions/pages found.
                      </MuiTableCellMigration>
                    </MuiTableRowMigration>
                  )}

                  {filteredModules.map((module) => {

                    const moduleOpen = expandedModules.has(
                      module.moduleName,
                    );

                    const moduleAllSelected =
                      module.pages.length > 0 &&
                      module.pages.every((page) => {
                        const actions =
                          getEffectivePermissionActions(page);

                        return ACTIONS.every((action) =>
                          Boolean(actions[action]),
                        );
                      });

                    const moduleHasSomeSelected =
                      module.pages.some((page) => {
                        const actions =
                          getEffectivePermissionActions(page);

                        return ACTIONS.some((action) =>
                          Boolean(actions[action]),
                        );
                      });

                    const moduleIndeterminate =
                      moduleHasSomeSelected && !moduleAllSelected;

                    return (
                      <React.Fragment key={module.moduleName}>

                        {/* MODULE */}

                        <MuiTableRowMigration className="permission-module-row permission-modern-module-row">

                          <MuiTableCellMigration>
                            <MuiLayoutBox className="permission-module-name" component="div">

                              <MuiButtonMigration
                                type="button"
                                className="permission-module-toggle"
                                onClick={() =>
                                  toggleModuleExpanded(
                                    module.moduleName,
                                  )
                                }
                                title={
                                  moduleOpen
                                    ? "Collapse module"
                                    : "Expand module"
                                }
                              >
                                <ChevronIcon open={moduleOpen} />
                              </MuiButtonMigration>

                              <ShieldIcon />

                              <MuiText component="strong" variant="inherit">
                                {module.moduleName}
                              </MuiText>

                              <MuiText className="permission-count-badge" component="span" variant="inherit">
                                {module.pages.length}
                              </MuiText>

                            </MuiLayoutBox>
                          </MuiTableCellMigration>

                          <MuiTableCellMigration colSpan="2" />

                          <MuiTableCellMigration className="permission-module-all-cell">
                            <MuiLayoutBox
                              className="permission-all-control"
                              title="Select all permissions for this module"
                             component="label">
                              <MuiText component="span" variant="inherit">ALL</MuiText>
                              <MuiInputMigration
                                type="checkbox"
                                className="permission-checkbox"
                                checked={moduleAllSelected}
                                ref={(element) => {
                                  if (element) {
                                    element.indeterminate =
                                      moduleIndeterminate;
                                  }
                                }}
                                onChange={() =>
                                  toggleModule(module)
                                }
                              />
                            </MuiLayoutBox>
                          </MuiTableCellMigration>

                        </MuiTableRowMigration>

                        {/* PAGES */}

                        {moduleOpen &&
                          module.pages.map((permission, index) => {

                            const permissionId =
                              normalizeId(permission.id);

                            const actions =
                              getEffectivePermissionActions(permission);

                            const selectedCount = ACTIONS.filter(
                              (action) => Boolean(actions[action]),
                            ).length;

                            const pageAllSelected =
                              selectedCount === ACTIONS.length;

                            const pageAllIndeterminate =
                              selectedCount > 0 &&
                              selectedCount < ACTIONS.length;

                            const isPanelOpen =
                              openPermissionId === permissionId;

                            const accessEnabled = Boolean(actions.view);

                            return (
                              <React.Fragment
                                key={`${permissionId}-${index}`}
                              >

                                <MuiTableRowMigration className="permission-page-row permission-modern-page-row">

                                  <MuiTableCellMigration>
                                    <MuiLayoutBox className="permission-page-name" component="div">
                                      <MuiText component="strong" variant="inherit">
                                        {permission.page}
                                      </MuiText>

                                      {permission.path && (
                                        <MuiText component="span" variant="inherit">
                                          {permission.path}
                                        </MuiText>
                                      )}
                                    </MuiLayoutBox>
                                  </MuiTableCellMigration>

                                  <MuiTableCellMigration className="permission-login-cell">
                                    <MuiInputMigration
                                      type="radio"
                                      name={`loginPage-${module.moduleName}`}
                                      className="permission-login-radio"
                                      checked={isSameId(
                                        loginPages[module.moduleName],
                                        permissionId,
                                      )}
                                      onChange={() =>
                                        selectLoginPage(permission)
                                      }
                                      aria-label={`Set ${permission.page} as login page`}
                                      title={`Set ${permission.page} as login page`}
                                    />
                                  </MuiTableCellMigration>

                                  <MuiTableCellMigration>
                                    <MuiText
                                      className={`permission-access-badge ${
                                        accessEnabled
                                          ? "enabled"
                                          : "disabled"
                                      }`}
                                     component="span" variant="inherit">
                                      {accessEnabled
                                        ? "Enabled"
                                        : "No access"}
                                    </MuiText>
                                  </MuiTableCellMigration>

                                  <MuiTableCellMigration className="permission-actions-cell">
                                    <MuiButtonMigration
                                      type="button"
                                      className={`permission-manage-button ${
                                        isPanelOpen ? "active" : ""
                                      }`}
                                      onClick={() =>
                                        togglePermissionActionPanel(
                                          permission,
                                        )
                                      }
                                    >
                                      <MuiText component="span" variant="inherit">
                                        Manage
                                      </MuiText>
                                      <MuiText
                                        className={`permission-manage-count ${
                                          pageAllSelected
                                            ? "complete"
                                            : ""
                                        }`}
                                       component="span" variant="inherit">
                                        {selectedCount}/
                                        {ACTIONS.length}
                                      </MuiText>
                                      <MuiText className="permission-manage-chevron" component="span" variant="inherit">
                                        {isPanelOpen ? "▲" : "▼"}
                                      </MuiText>
                                    </MuiButtonMigration>
                                  </MuiTableCellMigration>

                                </MuiTableRowMigration>

                                {isPanelOpen && (
                                  <MuiTableRowMigration className="permission-manage-row">
                                    <MuiTableCellMigration colSpan="4">
                                      <MuiLayoutBox className="permission-manage-panel" component="div">

                                        <MuiLayoutBox className="permission-manage-header" component="div">
                                          <MuiLayoutBox component="div">
                                            <MuiText component="strong" variant="inherit">
                                              Manage permissions
                                            </MuiText>
                                            <MuiText component="span" variant="inherit">
                                              {permission.page}
                                            </MuiText>
                                          </MuiLayoutBox>

                                          <MuiLayoutBox
                                            className="permission-inline-all"
                                            title="Select all permissions for this page"
                                           component="label">
                                            <MuiText component="span" variant="inherit">ALL</MuiText>
                                            <MuiInputMigration
                                              type="checkbox"
                                              className="permission-checkbox"
                                              checked={pageAllSelected}
                                              ref={(element) => {
                                                if (element) {
                                                  element.indeterminate =
                                                    pageAllIndeterminate;
                                                }
                                              }}
                                              onChange={() =>
                                                togglePageAll(permission)
                                              }
                                            />
                                          </MuiLayoutBox>
                                        </MuiLayoutBox>

                                        <MuiLayoutBox className="permission-action-grid" component="div">
                                          {ACTIONS.map((action) => {
                                            const label =
                                              action.charAt(0).toUpperCase() +
                                              action.slice(1);

                                            return (
                                              <MuiLayoutBox
                                                key={action}
                                                className={`permission-action-option ${
                                                  actions[action]
                                                    ? "selected"
                                                    : ""
                                                }`}
                                               component="label">
                                                <MuiText component="span" variant="inherit">
                                                  {label}
                                                </MuiText>
                                                {renderPermissionCheckbox(
                                                  permission,
                                                  action,
                                                )}
                                              </MuiLayoutBox>
                                            );
                                          })}
                                        </MuiLayoutBox>

                                        <MuiLayoutBox className="permission-manage-footer" component="div">
                                          <MuiText component="span" variant="inherit">
                                            {selectedCount} of {ACTIONS.length} permissions enabled
                                          </MuiText>
                                          <MuiText component="span" variant="inherit">
                                            Login page: {
                                              isSameId(
                                                loginPages[module.moduleName],
                                                permissionId,
                                              )
                                                ? "Selected"
                                                : "Not selected"
                                            }
                                          </MuiText>
                                        </MuiLayoutBox>

                                      </MuiLayoutBox>
                                    </MuiTableCellMigration>
                                  </MuiTableRowMigration>
                                )}

                              </React.Fragment>
                            );
                          })}

                      </React.Fragment>
                    );
                  })}

                </MuiTableBodyMigration>

              </MuiTableMigration>

            </MuiLayoutBox>

            {/* ========================================================
                FOOTER
            ======================================================== */}

            <MuiLayoutBox className="permission-footer" component="div">

              <MuiLayoutBox className="permission-footer-summary" component="div">

                <MuiText component="strong" variant="inherit">
                  {
                    selectedPermissions.size
                  }
                </MuiText>

                <MuiText component="span" variant="inherit">
                  permissions selected
                </MuiText>

                <MuiLayoutBox  component="span"/>

                <MuiText component="strong" variant="inherit">
                  {modules.length}
                </MuiText>

                <MuiText component="span" variant="inherit">
                  Modules
                </MuiText>

                <MuiLayoutBox  component="span"/>

                <MuiText component="strong" variant="inherit">
                  {permissionRows.length}
                </MuiText>

                <MuiText component="span" variant="inherit">
                  Pages
                </MuiText>

              </MuiLayoutBox>

              <MuiLayoutBox className="permission-footer-actions" component="div">

                <MuiButtonMigration
                  type="button"
                  className="permission-cancel-button"
                  onClick={
                    cancelChanges
                  }
                  disabled={saving}
                >
                  Cancel
                </MuiButtonMigration>

                <MuiButtonMigration
                  type="button"
                  className="permission-save-button"
                  onClick={
                    savePermissions
                  }
                  disabled={
                    !selectedRole ||
                    saving
                  }
                >

                  <MuiText component="span" variant="inherit">
                    ▣
                  </MuiText>

                  {saving
                    ? "Saving..."
                    : "Save Changes"}

                </MuiButtonMigration>

              </MuiLayoutBox>

            </MuiLayoutBox>


          </MuiLayoutBox>

        </MuiLayoutBox>
      )}

    </MuiLayoutBox>
  );
}
