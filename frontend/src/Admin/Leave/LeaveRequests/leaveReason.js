// Keep the persisted audit intact while presenting the employee's reason separately.
export function splitLeaveReason(value) {
  const original = String(value ?? "");
  const match = original.match(/^(\[Admin leave exception; authorized by EmployeeId \d+; UTC [^\]]+\][\s\S]*?) \| Request: ([\s\S]*)$/);
  return match
    ? { reason: match[2], auditDetails: match[1] }
    : { reason: original, auditDetails: "" };
}
