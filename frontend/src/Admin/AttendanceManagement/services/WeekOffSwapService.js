const API_BASE_URL = String(import.meta.env.VITE_ATTENDANCE_API_BASE_URL || "")
    .replace(/\/+$/, "");

const request = async (path, options = {}, employeeId) => {
    const token = localStorage.getItem("token");
    const localTestKey = import.meta.env.DEV ? import.meta.env.VITE_LOCAL_ATTENDANCE_TEST_KEY : "";
    const response = await fetch(`${API_BASE_URL}/api/Attendance${path}`, {
        ...options,
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(localTestKey && employeeId ? {
                "X-Spark-Local-Test-Key": localTestKey,
                "X-Spark-Local-EmployeeId": String(employeeId),
            } : {}),
            ...options.headers,
        },
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(payload?.message || `Weekly-off request failed (${response.status}).`);
    }
    return payload;
};

const WeekOffSwapService = {
    list: (employeeId) => request("/weekoff-swaps", {}, employeeId),
    create: (payload, employeeId) => request("/weekoff-swaps", {
        method: "POST",
        body: JSON.stringify(payload),
    }, employeeId),
    respond: (id, accept, employeeId) => request(`/weekoff-swaps/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ accept }),
    }, employeeId),
};

export default WeekOffSwapService;
