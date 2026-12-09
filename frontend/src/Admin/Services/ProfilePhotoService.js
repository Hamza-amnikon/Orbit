import { useEffect, useState } from "react";

let cachedEndpoint = "";
let cachedToken = "";
let cachedObjectUrl = "";
let pendingToken = "";
let pendingEndpoint = "";
let pendingPhotoRequest = null;
const PROFILE_PHOTO_TIMEOUT_MS = 10000;

function canonicalEndpoint(photoUrl) {
    if (!photoUrl) return "";
    let url = new URL(photoUrl, window.location.origin);
    const documentApiBase = import.meta.env.VITE_DOCUMENT_API_BASE_URL;
    if (documentApiBase) {
        const configuredApi = new URL(documentApiBase, window.location.origin);
        if (
            configuredApi.pathname.startsWith("/services/") &&
            url.pathname.toLowerCase() === "/api/document/profile-photo"
        ) {
            url = new URL(
                `${configuredApi.pathname.replace(/\/$/, "")}/api/Document/profile-photo`,
                window.location.origin,
            );
        }
        const isLocalHost = (host) => host === "localhost" || host === "127.0.0.1";
        if (
            isLocalHost(configuredApi.hostname) &&
            isLocalHost(url.hostname) &&
            url.port === configuredApi.port &&
            url.pathname.toLowerCase() === "/api/document/profile-photo"
        ) {
            url.protocol = configuredApi.protocol;
            url.hostname = configuredApi.hostname;
        }
    }
    url.search = "";
    url.hash = "";
    return url.toString();
}

export function getCachedAuthenticatedProfilePhoto(photoUrl) {
    const endpoint = canonicalEndpoint(photoUrl);
    const token = localStorage.getItem("token");
    return endpoint && endpoint === cachedEndpoint && token === cachedToken
        ? cachedObjectUrl || null
        : null;
}

export async function loadAuthenticatedProfilePhoto(photoUrl, { refresh = false } = {}) {
    const endpoint = canonicalEndpoint(photoUrl);
    if (!endpoint) return null;

    const token = localStorage.getItem("token");
    if (!token) throw new Error("Your Spark session has expired. Sign in again.");
    if (!refresh && endpoint === cachedEndpoint && token === cachedToken) return cachedObjectUrl || null;
    // Share an in-flight request even when multiple mounted avatars refresh at
    // once. A component unmount must not abort the shared request and discard
    // the in-memory cache for the next page.
    if (pendingPhotoRequest && endpoint === pendingEndpoint && token === pendingToken) return pendingPhotoRequest;

    pendingToken = token;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(
        () => controller.abort(),
        PROFILE_PHOTO_TIMEOUT_MS
    );
    pendingPhotoRequest = fetch(endpoint, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
    }).then(async (response) => {
        if (response.status === 404) {
            if (cachedObjectUrl) URL.revokeObjectURL(cachedObjectUrl);
            cachedEndpoint = endpoint;
            cachedToken = token;
            cachedObjectUrl = "";
            return null;
        }
        if (!response.ok) throw new Error(`Profile photo API returned ${response.status}.`);

        const objectUrl = URL.createObjectURL(await response.blob());
        if (cachedObjectUrl && cachedObjectUrl !== objectUrl) URL.revokeObjectURL(cachedObjectUrl);
        cachedEndpoint = endpoint;
        cachedToken = token;
        cachedObjectUrl = objectUrl;
        return objectUrl;
    }).finally(() => {
        window.clearTimeout(timeoutId);
        pendingPhotoRequest = null;
        pendingToken = "";
        pendingEndpoint = "";
    });
    pendingEndpoint = endpoint;

    return pendingPhotoRequest;
}

export function useAuthenticatedProfilePhoto(photoUrl) {
    const [imageUrl, setImageUrl] = useState(() => getCachedAuthenticatedProfilePhoto(photoUrl) || "");

    useEffect(() => {
        let active = true;
        const load = (refresh = false) => {
            if (!photoUrl) {
                setImageUrl("");
                return;
            }
            const cachedPhoto = !refresh && getCachedAuthenticatedProfilePhoto(photoUrl);
            if (cachedPhoto) {
                setImageUrl(cachedPhoto);
                return;
            }
            loadAuthenticatedProfilePhoto(photoUrl, { refresh })
                .then((url) => { if (active) setImageUrl(url || ""); })
                .catch(() => { if (active) setImageUrl(""); });
        };

        load();
        const onPhotoUpdated = () => load(true);
        window.addEventListener("spark:profile-photo-updated", onPhotoUpdated);
        return () => {
            active = false;
            window.removeEventListener("spark:profile-photo-updated", onPhotoUpdated);
        };
    }, [photoUrl]);

    return imageUrl;
}
