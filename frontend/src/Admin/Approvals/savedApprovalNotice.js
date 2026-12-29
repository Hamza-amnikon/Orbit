// A final decision may be stored even when its module callback fails.
// Never encourage a duplicate decision or display raw callback URLs/HTML.
export function savedApprovalNotice(data, expectedId, weeklyOffSwap = false) {
    if (!data || Number(data.approvalRequestId) !== Number(expectedId) ||
        !Number.isInteger(Number(expectedId)) || Number(expectedId) <= 0 ||
        !["Approved", "Rejected"].includes(data.status) ||
        typeof data.callbackError !== "string") return null;

    let reason = "The attendance or leave update is still pending. Contact an administrator to review synchronization.";
    const match = /^Callback returned HTTP \d{3}: (\{[\s\S]*\})$/.exec(data.callbackError);
    if (match) {
        try {
            const message = JSON.parse(match[1]).message;
            if (typeof message === "string" && message.trim() && message.length <= 1000 &&
                !/[<>]|https?:\/\/|token=/i.test(message)) reason = message.trim();
        } catch { /* Keep the safe fallback for non-JSON module failures. */ }
    }
    const decision = data.status === "Approved" ? "Approval" : "Rejection";
    return {
        title: decision + " saved; " + (weeklyOffSwap ? "swap not applied" : "update pending"),
        message: decision + " was saved. " + (weeklyOffSwap ? "The weekly-off swap has not been applied to attendance. " : "") + reason + " Do not submit the decision again.",
    };
}
