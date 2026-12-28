import { attendanceDateKey } from "./attendanceDate.js";

const getEventRows = (payload) => {
    if (Array.isArray(payload)) return payload;
    return [payload?.data, payload?.events, payload?.items, payload?.result]
        .find(Array.isArray) || [];
};

const isActiveEvent = (event) => {
    const rawStatus = event?.status ?? event?.eventStatus ?? event?.isActive;
    if (rawStatus === undefined || rawStatus === null || rawStatus === "") return true;
    if (rawStatus === true || rawStatus === 1) return true;
    return ["active", "true", "1", "published"].includes(String(rawStatus).trim().toLowerCase());
};

export const getActiveHolidayEvents = (payload) => getEventRows(payload)
    .filter((event) => {
        const type = String(
            event?.eventType ?? event?.type ?? event?.category ?? event?.eventCategory ?? ""
        ).trim().toLowerCase();
        return isActiveEvent(event) && type.includes("holiday");
    })
    .map((event) => {
        const date = event?.eventDate ?? event?.date ?? event?.holidayDate ?? event?.startDate ?? event?.startDateTime;
        const dateKey = attendanceDateKey(date);
        if (!dateKey) return null;

        const name = event?.eventName ?? event?.name ?? event?.title ?? event?.holidayName ?? "Company Holiday";
        return {
            id: event?.eventId ?? event?.eventID ?? event?.id ?? `${name}-${dateKey}`,
            name,
            type: event?.eventType ?? event?.type ?? event?.category ?? "Holiday",
            date: dateKey,
            locationCode: event?.locationCode ?? event?.LocationCode ?? "",
        };
    })
    .filter(Boolean);

// Use the same location-code/name mapping as the backend holiday lookup.
export const holidayAppliesToLocation = (holiday, employeeLocation, locations = []) => {
    const normalize = (value) => String(value ?? "").trim().toUpperCase();
    const scope = normalize(holiday?.locationCode);
    if (["", "ALL", "GLOBAL", "*"].includes(scope)) return true;
    const employee = normalize(employeeLocation);
    if (!employee) return false;
    if (scope === employee) return true;
    return locations.some((location) => normalize(location.locationCode ?? location.LocationCode) === scope &&
        [location.locationCode ?? location.LocationCode, location.locationName ?? location.LocationName]
            .some((value) => normalize(value) === employee));
};
