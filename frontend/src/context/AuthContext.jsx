import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useMemo
} from "react";

import authService from "../Admin/Services/authService";

import {
    getProfile,
    validateEmployeeSession
} from "../Admin/Services/ProfileService";
import PolicyService from "../Admin/Services/PolicyService";

import {
    getRolePermissions,
    getPermissions
} from "../Admin/Services/PermissionService";


const AuthContext = createContext(null);


/*
=========================================================
ONBOARDING API
=========================================================
*/

const ONBOARDING_API_URL =
    import.meta.env.VITE_ONBOARDING_API_URL ||
    "/services/onboarding";
const DOCUMENT_API_URL = import.meta.env.VITE_DOCUMENT_API_BASE_URL;

const isActiveEmployeeProfile = (employeeProfile) =>
    String(employeeProfile?.status ?? employeeProfile?.Status ?? "")
        .trim()
        .toLowerCase() === "active";


/*
=========================================================
AUTH PROVIDER
=========================================================
*/

export function AuthProvider({ children }) {

    /*
    =========================================================
    AUTHENTICATION STATE
    =========================================================
    */

    const [user, setUser] = useState(null);

    const [profile, setProfile] = useState(null);


    /*
    =========================================================
    PERMISSIONS
    =========================================================
    */

    const [permissions, setPermissions] = useState([]);

    const [permissionCatalog, setPermissionCatalog] =
        useState([]);


    /*
    =========================================================
    LOADING
    =========================================================
    */

    const [loading, setLoading] = useState(true);

    const [profileLoading, setProfileLoading] =
        useState(false);


    /*
    =========================================================
    ONBOARDING ACCESS
    =========================================================

    false = employee does NOT have all documents approved

    true = all required documents are approved
    */

    const [sparkAccessGranted, setSparkAccessGranted] =
        useState(false);

    const [sparkAccessLoading, setSparkAccessLoading] =
        useState(true);

    const [onboardingStep, setOnboardingStep] =
        useState("documents");

    const [pendingPolicyIds, setPendingPolicyIds] =
        useState([]);


    /*
    =========================================================
    CHECK SPARK ACCESS
    =========================================================

    Required documents are checked by the onboarding backend.
    Once approved, every published policy that requires
    acknowledgement must also be acknowledged by this employee.

    The backend must return:

    {
        success: true,
        employeeId: 38,
        accessGranted: true
    }

    Full access is granted only after the documents and all
    required published policy acknowledgements are complete.
    =========================================================
    */

    const checkSparkAccess = useCallback(
        async (
            currentEmployeeId,
            showLoading = true
        ) => {

            if (!currentEmployeeId) {

                console.warn(
                    "AuthContext: Employee ID not available for Spark access check."
                );

                setSparkAccessGranted(false);
                setOnboardingStep("documents");
                setPendingPolicyIds([]);

                if (showLoading) {
                    setSparkAccessLoading(false);
                }

                return false;
            }


            let documentsApproved = false;

            try {

                if (showLoading) {
                    setSparkAccessLoading(true);
                }

                // Keep a frontend fail-safe for the conditional payslip rule as
                // well as the backend check. This prevents an older deployed
                // onboarding service from granting access after an Experience Certificate has
                // been uploaded but before the required payslip is approved.
                if (DOCUMENT_API_URL) {
                    const documentsResponse = await fetch(
                        `${DOCUMENT_API_URL}/api/Document/employee/${currentEmployeeId}`
                    );
                    if (!documentsResponse.ok && documentsResponse.status !== 404) {
                        throw new Error(
                            `Employee documents API returned ${documentsResponse.status}`
                        );
                    }

                    const rawDocuments = documentsResponse.status === 404
                        ? []
                        : await documentsResponse.json();
                    const documents = Array.isArray(rawDocuments)
                        ? rawDocuments
                        : rawDocuments ? [rawDocuments] : [];
                    const documentType = (document) => String(
                        document?.documentType ?? document?.DocumentType ??
                        document?.documentName ?? document?.DocumentName ?? ""
                    ).trim().toLowerCase();
                    const experienceCertificateUploaded = documents.some((document) =>
                        ["experience certificate", "experiencecertificate", "experience_certificate", "experience letter"]
                            .includes(documentType(document)) &&
                        Boolean(document?.documentPath ?? document?.DocumentPath)
                    );

                    if (experienceCertificateUploaded) {
                        const approvedPayslip = documents.some((document) =>
                            ["last company payslip", "lastcompanypayslip", "last_company_payslip"]
                                .includes(documentType(document)) &&
                            String(document?.status ?? document?.Status ?? "").trim().toLowerCase() === "approved" &&
                            Boolean(document?.documentPath ?? document?.DocumentPath)
                        );

                        if (!approvedPayslip) {
                            setSparkAccessGranted(false);
                            setOnboardingStep("documents");
                            setPendingPolicyIds([]);
                            return false;
                        }
                    }
                }


                console.log(
                    "AuthContext: Checking Spark document access...",
                    currentEmployeeId
                );


                const response = await fetch(
                    `${ONBOARDING_API_URL}/api/Onboarding/${currentEmployeeId}/access`
                );


                if (!response.ok) {

                    throw new Error(
                        `Spark access API returned ${response.status}`
                    );

                }


                const data = await response.json();


                documentsApproved =
                    data?.accessGranted === true;

                console.log(
                    "AuthContext: Required documents approved:",
                    documentsApproved
                );

                if (!documentsApproved) {
                    setSparkAccessGranted(false);
                    setOnboardingStep("documents");
                    setPendingPolicyIds([]);
                    return false;
                }

                const policyResponse = await PolicyService.getPolicies({
                    status: "Published",
                });
                if (policyResponse?.success === false) {
                    throw new Error("Unable to confirm published company policies.");
                }
                const policies = Array.isArray(policyResponse?.data)
                    ? policyResponse.data
                    : Array.isArray(policyResponse)
                        ? policyResponse
                        : null;
                if (!policies) {
                    throw new Error("Published company policies could not be verified.");
                }
                const acknowledgementRequiredPolicies = policies.filter(
                    (policy) =>
                        String(policy.status ?? policy.Status ?? "Published").toLowerCase() === "published" &&
                        (policy.acknowledgementRequired === true ||
                            policy.acknowledgementRequired === "true" ||
                            policy.AcknowledgementRequired === true ||
                            policy.AcknowledgementRequired === "true")
                );
                const acknowledgements = await Promise.all(
                    acknowledgementRequiredPolicies.map(async (policy) => {
                        const policyId = policy.policyId ?? policy.PolicyId ?? policy.id;
                        if (!policyId) {
                            throw new Error("A published policy is missing its ID.");
                        }

                        const acknowledgement =
                            await PolicyService.getAcknowledgement(policyId);
                        if (acknowledgement?.success === false) {
                            throw new Error(`Unable to verify acknowledgement for policy ${policyId}.`);
                        }
                        return {
                            policyId,
                            acknowledged: acknowledgement?.acknowledged === true,
                        };
                    })
                );

                const pending = acknowledgements
                    .filter((item) => !item.acknowledged)
                    .map((item) => item.policyId);
                const accessGranted = pending.length === 0;

                setPendingPolicyIds(pending);
                setOnboardingStep(accessGranted ? "complete" : "policies");

                setSparkAccessGranted(
                    accessGranted
                );


                return accessGranted;

            }
            catch (error) {

                console.error(
                    "AuthContext: Spark access check failed:",
                    error
                );


                /*
                IMPORTANT:

                If the onboarding or policy API fails, do NOT
                give full Spark access. Keep the employee on the
                step that still needs to be confirmed.
                */

                setSparkAccessGranted(false);
                // Do not redirect to Company Policies unless we confirmed
                // at least one published policy requiring acknowledgement.
                setOnboardingStep(documentsApproved ? "verification" : "documents");
                setPendingPolicyIds([]);

                return false;

            }
            finally {

                if (showLoading) {
                    setSparkAccessLoading(false);
                }

            }

        },
        []
    );


    /*
    =========================================================
    LOAD PROFILE
    =========================================================
    */

    const loadProfile = useCallback(
        async () => {

            const token =
                localStorage.getItem("token");


            /*
            -------------------------------------------------
            NO TOKEN
            -------------------------------------------------
            */

            if (!token) {

                setProfile(null);

                setPermissions([]);

                setPermissionCatalog([]);

                setSparkAccessGranted(false);
                setOnboardingStep("documents");
                setPendingPolicyIds([]);

                setSparkAccessLoading(false);

                setProfileLoading(false);

                return null;
            }


            try {

                setProfileLoading(true);


                console.log(
                    "AuthContext: Loading authenticated employee profile..."
                );


                /*
                -------------------------------------------------
                LOAD EMPLOYEE PROFILE
                -------------------------------------------------
                */

                const profileData =
                    await getProfile();

                if (!isActiveEmployeeProfile(profileData)) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("role");
                    setUser(null);
                    setProfile(null);
                    setPermissions([]);
                    setPermissionCatalog([]);
                    setSparkAccessGranted(false);
                    setOnboardingStep("verification");
                    setPendingPolicyIds([]);
                    return null;
                }


                console.log(
                    "AuthContext Profile:",
                    profileData
                );


                setProfile(
                    profileData
                );


                /*
                -------------------------------------------------
                GET EMPLOYEE ID
                -------------------------------------------------
                */

                const currentEmployeeId =

                    profileData?.employeeId ??
                    profileData?.EmployeeId ??
                    profileData?.employeeID ??
                    profileData?.EmployeeID ??
                    null;


                console.log(
                    "AuthContext Employee ID:",
                    currentEmployeeId
                );


                /*
                -------------------------------------------------
                CHECK DOCUMENT APPROVAL
                -------------------------------------------------
                */

                await checkSparkAccess(
                    currentEmployeeId
                );


                /*
                -------------------------------------------------
                LOAD ALL PERMISSION DEFINITIONS
                -------------------------------------------------
                */

                const allPermissions =
                    await getPermissions();


                console.log(
                    "AuthContext Permission Catalog:",
                    allPermissions
                );


                setPermissionCatalog(
                    allPermissions || []
                );


                /*
                -------------------------------------------------
                LOAD ROLE PERMISSIONS
                -------------------------------------------------
                */

                const roleId =
                    profileData?.roleId;


                if (roleId) {

                    const rolePermissions =
                        await getRolePermissions(
                            roleId
                        );


                    console.log(
                        "AuthContext Role Permissions:",
                        rolePermissions
                    );


                    setPermissions(
                        rolePermissions || []
                    );

                }
                else {

                    console.warn(
                        "AuthContext: No roleId found in profile."
                    );


                    setPermissions([]);

                }


                /*
                -------------------------------------------------
                KEEP TOKEN + PROFILE TOGETHER
                -------------------------------------------------
                */

                setUser({

                    token,

                    ...profileData

                });


                return profileData;

            }
            catch (error) {

                console.error(
                    "AuthContext Profile Error:",
                    error
                );


                setProfile(null);

                setPermissions([]);

                setPermissionCatalog([]);

                setSparkAccessGranted(false);
                setOnboardingStep("documents");
                setPendingPolicyIds([]);


                if ([401, 403].includes(error?.response?.status)) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("role");
                    setUser(null);
                } else {
                    setUser({ token });
                }


                return null;

            }
            finally {

                setProfileLoading(false);

            }

        },
        [
            checkSparkAccess
        ]
    );


    /*
    =========================================================
    CHECK AUTHENTICATION
    =========================================================
    */

    const checkAuth = useCallback(
        async () => {

            // The OAuth callback supplies a fresh token in its URL. Skip the
            // persisted-token check here so an older token cannot race with
            // completeLogin() while the callback is finishing.
            if (window.location.pathname === "/auth/callback") {

                setUser(null);
                setProfile(null);
                setLoading(false);
                setSparkAccessLoading(false);

                return;

            }

            const token =
                localStorage.getItem("token");


            console.log(
                "AuthContext: Token exists:",
                !!token
            );


            /*
            -----------------------------------------------------
            NO TOKEN
            -----------------------------------------------------
            */

            if (!token) {

                setUser(null);

                setProfile(null);

                setSparkAccessGranted(false);
                setOnboardingStep("documents");
                setPendingPolicyIds([]);

                setSparkAccessLoading(false);

                setLoading(false);

                return;
            }


            /*
            -----------------------------------------------------
            TOKEN EXISTS
            -----------------------------------------------------
            */

            setUser({

                token

            });


            /*
            -----------------------------------------------------
            AUTHENTICATION STATE LOADED
            -----------------------------------------------------
            */

            /*
            -----------------------------------------------------
            LOAD CURRENT EMPLOYEE PROFILE
            -----------------------------------------------------
            */

            await loadProfile();
            setLoading(false);

        },
        [
            loadProfile
        ]
    );


    /*
    =========================================================
    INITIAL AUTH CHECK
    =========================================================
    */

    useEffect(
        () => {

            checkAuth();

        },
        [
            checkAuth
        ]
    );

    useEffect(() => {
        if (!user?.token || !profile || !isActiveEmployeeProfile(profile)) return undefined;

        let validationInFlight = false;
        const validateSession = async () => {
            if (validationInFlight || document.visibilityState === "hidden") return;
            validationInFlight = true;
            try {
                await validateEmployeeSession();
            } catch (error) {
                if (![401, 403].includes(error?.response?.status)) {
                    console.warn("AuthContext: Could not refresh employee access status.", error);
                }
            } finally {
                validationInFlight = false;
            }
        };

        const interval = window.setInterval(validateSession, 30_000);
        window.addEventListener("focus", validateSession);
        return () => {
            window.clearInterval(interval);
            window.removeEventListener("focus", validateSession);
        };
    }, [user?.token, profile]);


    /*
    =========================================================
    LOGIN
    =========================================================

    Microsoft authentication remains unchanged.
    =========================================================
    */

    const login = () => {

        console.log(
            "AuthContext: Starting Microsoft login..."
        );


        authService.login();

    };


    /*
    =========================================================
    COMPLETE LOGIN
    =========================================================

    Called by AuthCallback.jsx after the backend
    sends the JWT back to the frontend.
    =========================================================
    */

    const completeLogin =
        useCallback(
            async (token) => {

                console.log(
                    "AuthContext: Completing authentication..."
                );


                /*
                -------------------------------------------------
                VALIDATE TOKEN
                -------------------------------------------------
                */

                if (!token) {

                    throw new Error(
                        "Authentication token was not provided."
                    );

                }


                /*
                -------------------------------------------------
                SAVE JWT
                -------------------------------------------------
                */

                localStorage.setItem(
                    "token",
                    token
                );


                console.log(
                    "AuthContext: Token saved successfully."
                );


                /*
                -------------------------------------------------
                TEMPORARY AUTHENTICATED USER
                -------------------------------------------------
                */

                setUser({

                    token

                });


                /*
                -------------------------------------------------
                LOAD EMPLOYEE PROFILE
                -------------------------------------------------
                */

                setProfileLoading(true);


                try {

                    const profileData =
                        await getProfile();


                    setProfile(
                        profileData
                    );


                    /*
                    -------------------------------------------------
                    GET EMPLOYEE ID
                    -------------------------------------------------
                    */

                    const currentEmployeeId =

                        profileData?.employeeId ??
                        profileData?.EmployeeId ??
                        profileData?.employeeID ??
                        profileData?.EmployeeID ??
                        null;


                    console.log(
                        "AuthContext: Employee ID:",
                        currentEmployeeId
                    );


                    // The employee profile validates the login. Module and
                    // onboarding services are supplemental and must not turn
                    // a successful sign-in into a logout when temporarily down.
                    const roleId = profileData?.roleId;
                    setUser({ token, ...profileData });

                    try {
                        await checkSparkAccess(currentEmployeeId);
                    } catch (accessError) {
                        console.error("AuthContext: Onboarding access check failed:", accessError);
                        setSparkAccessGranted(false);
                        setOnboardingStep("verification");
                        setPendingPolicyIds([]);
                    }

                    try {
                        const allPermissions = await getPermissions();
                        setPermissionCatalog(allPermissions || []);

                        if (roleId) {
                            const rolePermissions = await getRolePermissions(roleId);
                            setPermissions(rolePermissions || []);
                        } else {
                            setPermissions([]);
                        }
                    } catch (permissionError) {
                        console.error("AuthContext: Permission loading failed after login:", permissionError);
                        setPermissionCatalog([]);
                        setPermissions([]);
                    }


                    console.log(
                        "AuthContext: Authenticated Employee:",
                        profileData
                    );


                    /*
                    -------------------------------------------------
                    SAVE EMPLOYEE PROFILE
                    -------------------------------------------------
                    */

                    setProfile(
                        profileData
                    );


                    /*
                    -------------------------------------------------
                    SAVE TOKEN + PROFILE
                    -------------------------------------------------
                    */

                    setUser({

                        token,

                        ...profileData

                    });


                    return {

                        ...profileData

                    };

                }
                catch (error) {

                    console.error(
                        "AuthContext: Failed to load employee profile:",
                        error
                    );


                    // Only an explicit unauthorized profile response means
                    // this session is invalid. Preserve the token on transient
                    // network or server errors so the employee is not signed out.
                    if ([401, 403].includes(error?.response?.status)) {
                        localStorage.removeItem("token");
                        localStorage.removeItem("role");
                        setUser(null);
                        setProfile(null);
                    } else {
                        setUser({ token });
                    }

                    setSparkAccessGranted(false);
                    setOnboardingStep("verification");
                    setPendingPolicyIds([]);

                    throw error;

                }
                finally {

                    setProfileLoading(false);

                }

            },
            [
                checkSparkAccess
            ]
        );


    /*
    =========================================================
    LOGOUT
    =========================================================
    */

    const logout = () => {

        console.log(
            "AuthContext: Logging out..."
        );


        /*
        -------------------------------------------------
        CLEAR FRONTEND AUTHENTICATION STATE
        -------------------------------------------------
        */

        localStorage.removeItem(
            "token"
        );

        localStorage.removeItem(
            "role"
        );


        setUser(null);

        setProfile(null);

        setPermissions([]);

        setPermissionCatalog([]);

        setSparkAccessGranted(false);
        setOnboardingStep("documents");
        setPendingPolicyIds([]);

        setSparkAccessLoading(false);


        /*
        -------------------------------------------------
        LET AUTHSERVICE PERFORM LOGOUT REDIRECT
        -------------------------------------------------
        */

        authService.logout();

    };


    /*
    =========================================================
    CURRENT LOGGED-IN EMPLOYEE ID
    =========================================================
    */

    const employeeId =

        profile?.employeeId ??
        profile?.EmployeeId ??
        profile?.employeeID ??
        profile?.EmployeeID ??

        user?.employeeId ??
        user?.EmployeeId ??
        user?.employeeID ??
        user?.EmployeeID ??

        null;

    const updateProfile = useCallback((profileUpdates) => {
        if (!profileUpdates || typeof profileUpdates !== "object") return;
        setProfile((current) => ({ ...(current || {}), ...profileUpdates }));
        setUser((current) => current ? { ...current, ...profileUpdates } : current);
    }, []);


    /*
    =========================================================
    AUTOMATIC SPARK ACCESS REFRESH
    =========================================================

    If HR approves the final required document while the
    employee is already logged in, the frontend will re-check
    the onboarding API every 10 seconds.

    When the API returns:

        accessGranted: true

    Spark access is immediately unlocked without requiring
    logout/login or a page refresh.

    The background check is silent so the whole application
    does not show a loading screen every 10 seconds.
    =========================================================
    */

    useEffect(() => {

        // The profile load performs the initial access check. Starting another
        // check here races that result during login and can briefly redirect
        // an approved employee to Settings. Start only the background refresh
        // after the initial profile/access checks have settled.
        if (!user || !employeeId || loading || profileLoading || sparkAccessLoading) {
            return;
        }

        // Continue checking for HR approval changes while the tab is visible.
        // A 30-second interval avoids an unnecessary request every 10 seconds,
        // especially when the employee has the app open in a background tab.
        const refreshVisibleAccess = () => {
            if (document.visibilityState !== "hidden") {
                checkSparkAccess(employeeId, false);
            }
        };

        const accessRefreshInterval = setInterval(
            refreshVisibleAccess,
            30000
        );

        document.addEventListener(
            "visibilitychange",
            refreshVisibleAccess
        );

        return () => {

            clearInterval(
                accessRefreshInterval
            );

            document.removeEventListener(
                "visibilitychange",
                refreshVisibleAccess
            );

        };

    }, [
        user,
        employeeId,
        loading,
        profileLoading,
        sparkAccessLoading,
        checkSparkAccess
    ]);


    /*
    =========================================================
    CURRENT Employee ID
    =========================================================
    */

    const AzureEmployeeId =

        profile?.AzureEmployeeId ??
        profile?.AzureEmployeeId ??
        profile?.AzureEmployeeId ??

        user?.AzureEmployeeId ??
        user?.AzureEmployeeId ??

        null;


    /*
    =========================================================
    CURRENT EMPLOYEE NAME
    =========================================================
    */

    const employeeName =

        profile?.employeeName ??
        profile?.EmployeeName ??

        profile?.displayName ??
        profile?.DisplayName ??

        profile?.name ??
        profile?.Name ??

        profile?.fullName ??
        profile?.FullName ??

        user?.employeeName ??
        user?.EmployeeName ??

        user?.displayName ??
        user?.DisplayName ??

        user?.name ??

        null;


    /*
    =========================================================
    EMAIL
    =========================================================
    */

    const email =

        profile?.email ??
        profile?.Email ??

        user?.email ??
        user?.Email ??

        null;


    /*
    =========================================================
    DEPARTMENT
    =========================================================
    */

    const department =

        profile?.department ??
        profile?.Department ??

        profile?.departmentName ??
        profile?.DepartmentName ??

        user?.department ??
        user?.Department ??

        null;


    /*
    =========================================================
    DESIGNATION
    =========================================================
    */

    const designation =

        profile?.designation ??
        profile?.Designation ??

        profile?.designationName ??
        profile?.DesignationName ??

        profile?.jobTitle ??
        profile?.JobTitle ??

        user?.designation ??
        user?.Designation ??

        null;


    /*
    =========================================================
    STATUS
    =========================================================
    */

    const status =

        profile?.status ??
        profile?.Status ??

        user?.status ??
        user?.Status ??

        null;


    /*
    =========================================================
    TEMPORARY ROLE
    =========================================================
    */

    const role = "Admin";

    const roleId =

        profile?.roleId ??
        user?.roleId ??

        null;


    /*
    =========================================================
    PERMISSION HELPERS
    =========================================================
    */

    const normalizePath = (path) => {

        if (!path) {

            return "";

        }


        let normalized =
            path
                .trim()
                .toLowerCase();


        /*
        -------------------------------------------------
        "/" and "/dashboard"
        are treated as the same page.
        -------------------------------------------------
        */

        if (normalized === "/") {

            return "/dashboard";

        }


        /*
        -------------------------------------------------
        REMOVE TRAILING SLASH
        -------------------------------------------------
        */

        if (
            normalized.length > 1 &&
            normalized.endsWith("/")
        ) {

            normalized =
                normalized.slice(
                    0,
                    -1
                );

        }


        return normalized;

    };


    /*
    =========================================================
    GET PERMISSION ID
    =========================================================
    */

    const getPermissionId =
        (permission) => {

            return (

                permission?.permissionId ??
                permission?.PermissionId ??
                permission?.permissionID ??
                permission?.PermissionID ??
                permission?.id ??
                permission?.Id ??
                permission?.permission?.id ??
                permission?.permission?.PermissionId ??

                null

            );

        };


    /*
    =========================================================
    GET PERMISSION PATH
    =========================================================
    */

    const getPermissionPath =
        (permission) => {

            return (

                permission?.path ??
                permission?.Path ??

                permission?.route ??
                permission?.Route ??

                permission?.url ??
                permission?.Url ??

                permission?.pageUrl ??
                permission?.PageUrl ??

                permission?.permissionPath ??
                permission?.PermissionPath ??

                permission?.pagePath ??
                permission?.PagePath ??

                permission?.permission?.path ??
                permission?.permission?.Path ??

                permission?.permission?.route ??
                permission?.permission?.Route ??

                permission?.permission?.url ??
                permission?.permission?.Url ??

                permission?.permission?.pageUrl ??
                permission?.permission?.PageUrl ??

                permission?.permission?.pagePath ??
                permission?.permission?.PagePath ??

                null

            );

        };


    /*
    =========================================================
    GET MODULE LOGIN ROUTE
    =========================================================
    */

    const moduleLoginRoutes =
        useMemo(
            () => {

                const routes = {};


                if (
                    !Array.isArray(
                        permissionCatalog
                    ) ||
                    !Array.isArray(
                        permissions
                    ) ||
                    permissionCatalog.length === 0 ||
                    permissions.length === 0
                ) {

                    return routes;

                }


                const isEnabled =
                    (value) =>

                        value === true ||
                        value === "true" ||
                        value === 1 ||
                        value === "1";


                /*
                -------------------------------------------------
                BUILD PERMISSION ID
                -> PERMISSION DEFINITION
                -------------------------------------------------
                */

                const permissionById =
                    new Map();


                permissionCatalog.forEach(
                    (permission) => {

                        const id =
                            getPermissionId(
                                permission
                            );


                        if (
                            id !== null &&
                            id !== undefined
                        ) {

                            permissionById.set(
                                String(id),
                                permission
                            );

                        }

                    }
                );


                /*
                -------------------------------------------------
                BUILD MODULE
                -> SELECTED LOGIN ROUTE
                -------------------------------------------------
                */

                const loginRouteByModule =
                    new Map();


                permissions.forEach(
                    (rolePermission) => {

                        const isLoginPage =
                            rolePermission?.isLoginPage ??
                            rolePermission?.IsLoginPage ??
                            false;


                        const canView =
                            rolePermission?.canView ??
                            rolePermission?.CanView ??
                            false;


                        if (
                            !isEnabled(
                                isLoginPage
                            ) ||
                            !isEnabled(
                                canView
                            )
                        ) {

                            return;

                        }


                        const permissionId =
                            getPermissionId(
                                rolePermission
                            );


                        if (
                            permissionId === null ||
                            permissionId === undefined
                        ) {

                            return;

                        }


                        const permissionDefinition =
                            permissionById.get(
                                String(
                                    permissionId
                                )
                            );


                        if (
                            !permissionDefinition
                        ) {

                            return;

                        }


                        const moduleName =

                            permissionDefinition?.module ??
                            permissionDefinition?.Module ??
                            permissionDefinition?.moduleName ??
                            permissionDefinition?.ModuleName ??

                            "";


                        const loginRoute =
                            getPermissionPath(
                                permissionDefinition
                            );


                        if (
                            !String(
                                moduleName
                            ).trim() ||
                            !loginRoute
                        ) {

                            return;

                        }


                        const moduleKey =
                            String(
                                moduleName
                            )
                                .trim()
                                .toLowerCase();


                        /*
                        -------------------------------------------------
                        ONE LOGIN PAGE PER MODULE
                        -------------------------------------------------
                        */

                        if (
                            !loginRouteByModule.has(
                                moduleKey
                            )
                        ) {

                            loginRouteByModule.set(
                                moduleKey,
                                normalizePath(
                                    loginRoute
                                )
                            );

                        }

                    }
                );


                /*
                -------------------------------------------------
                CONNECT EVERY MODULE ENTRY
                ROUTE TO ITS LOGIN ROUTE
                -------------------------------------------------
                */

                permissionCatalog.forEach(
                    (moduleDefinition) => {

                        const moduleRoute =
                            normalizePath(
                                getPermissionPath(
                                    moduleDefinition
                                )
                            );


                        if (!moduleRoute) {

                            return;

                        }


                        const moduleName =

                            moduleDefinition?.module ??
                            moduleDefinition?.Module ??
                            moduleDefinition?.moduleName ??
                            moduleDefinition?.ModuleName ??

                            "";


                        const moduleKey =
                            String(
                                moduleName
                            )
                                .trim()
                                .toLowerCase();


                        if (!moduleKey) {

                            return;

                        }


                        const loginRoute =
                            loginRouteByModule.get(
                                moduleKey
                            );


                        if (loginRoute) {

                            routes[moduleRoute] =
                                loginRoute;

                        }

                    }
                );


                return routes;

            },
            [
                permissions,
                permissionCatalog
            ]
        );


    /*
    =========================================================
    GET MODULE LOGIN ROUTE
    =========================================================
    */

    const getModuleLoginRoute =
        useCallback(
            (moduleRoute) => {

                const normalizedModuleRoute =
                    normalizePath(
                        moduleRoute
                    );


                if (!normalizedModuleRoute) {

                    return null;

                }


                return (
                    moduleLoginRoutes[
                        normalizedModuleRoute
                    ] || null
                );

            },
            [
                moduleLoginRoutes
            ]
        );


    /*
    =========================================================
    CHECK USER PERMISSION
    =========================================================
    */

    const hasPermission = (
        path,
        action = "view"
    ) => {

        const normalizedPath =
            normalizePath(
                path
            );


        if (!normalizedPath) {

            return false;

        }


        /*
        -------------------------------------------------
        ONBOARDING SETTINGS ACCESS
        -------------------------------------------------

        Employees who have not completed all required
        documents must still be able to access Settings
        and upload/complete their documents.

        This does NOT grant access to other Spark modules.
        AppRoutes.jsx OnboardingGuard blocks those routes.
        -------------------------------------------------
        */

        const isSettingsRoute =
            normalizedPath === "/settings" ||
            normalizedPath.startsWith("/settings/");

        if (
            !sparkAccessGranted &&
            isSettingsRoute
        ) {
            return true;
        }


        /*
        -------------------------------------------------
        FIND PERMISSION DEFINITION
        -------------------------------------------------
        */

        const permissionDefinition =
            permissionCatalog.find(
                (permission) =>

                    normalizePath(
                        getPermissionPath(
                            permission
                        )
                    ) === normalizedPath
            );


        if (!permissionDefinition) {

            return false;

        }


        const permissionId =
            getPermissionId(
                permissionDefinition
            );


        if (!permissionId) {

            return false;

        }


        /*
        -------------------------------------------------
        FIND ROLE PERMISSION
        -------------------------------------------------
        */

        const rolePermission =
            permissions.find(
                (permission) =>

                    String(
                        getPermissionId(
                            permission
                        )
                    ) ===
                    String(
                        permissionId
                    )
            );


        if (!rolePermission) {

            return false;

        }


        /*
        -------------------------------------------------
        SUPPORTS:
        true
        "true"
        1
        "1"
        -------------------------------------------------
        */

        const isEnabled =
            (value) => {

                return (

                    value === true ||
                    value === "true" ||
                    value === 1 ||
                    value === "1"

                );

            };


        switch (
            action.toLowerCase()
        ) {

            case "view":

                return (

                    isEnabled(
                        rolePermission.canView
                    ) ||

                    isEnabled(
                        rolePermission.CanView
                    )

                );


            case "create":

                return (

                    isEnabled(
                        rolePermission.canCreate
                    ) ||

                    isEnabled(
                        rolePermission.CanCreate
                    )

                );


            case "edit":

                return (

                    isEnabled(
                        rolePermission.canEdit
                    ) ||

                    isEnabled(
                        rolePermission.CanEdit
                    )

                );


            case "delete":

                return (

                    isEnabled(
                        rolePermission.canDelete
                    ) ||

                    isEnabled(
                        rolePermission.CanDelete
                    )

                );


            case "approve":

                return (

                    isEnabled(
                        rolePermission.canApprove
                    ) ||

                    isEnabled(
                        rolePermission.CanApprove
                    )

                );


            case "export":

                return (

                    isEnabled(
                        rolePermission.canExport
                    ) ||

                    isEnabled(
                        rolePermission.CanExport
                    )

                );


            default:

                return false;

        }

    };


    /*
    =========================================================
    PROVIDER
    =========================================================
    */

    return (

        <AuthContext.Provider
            value={{

                /*
                ---------------------------------------------
                AUTHENTICATION
                ---------------------------------------------
                */

                user,

                loading,

                isAuthenticated:
                    !!user && isActiveEmployeeProfile(profile),


                /*
                ---------------------------------------------
                PROFILE
                ---------------------------------------------
                */

                profile,

                profileLoading,


                /*
                ---------------------------------------------
                SPARK DOCUMENT ACCESS
                ---------------------------------------------
                */

                sparkAccessGranted,

                sparkAccessLoading,

                onboardingStep,

                pendingPolicyIds,

                checkSparkAccess,


                /*
                ---------------------------------------------
                PERMISSIONS
                ---------------------------------------------
                */

                permissionCatalog,

                permissions,

                hasPermission,

                getModuleLoginRoute,


                /*
                ---------------------------------------------
                REFRESH PROFILE
                ---------------------------------------------
                */

                refreshProfile:
                    loadProfile,

                updateProfile,


                /*
                ---------------------------------------------
                CURRENT EMPLOYEE
                ---------------------------------------------
                */

                employeeId,

                AzureEmployeeId,

                employeeName,

                email,

                department,

                designation,

                status,


                /*
                ---------------------------------------------
                TEMPORARY ACCESS
                ---------------------------------------------
                */

                role,

                roleId,


                /*
                ---------------------------------------------
                ACTIONS
                ---------------------------------------------
                */

                login,

                completeLogin,

                logout,

                checkAuth

            }}
        >

            {children}

        </AuthContext.Provider>

    );

}


/*
=========================================================
USE AUTH
=========================================================
*/

export function useAuth() {

    return useContext(
        AuthContext
    );

}
