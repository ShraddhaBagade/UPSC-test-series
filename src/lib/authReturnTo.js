const fixedDestinations = new Set(["/checkout", "/my-purchases"]);

export function getAuthReturnTo(value) {
  if (fixedDestinations.has(value)) return value;

  // Only these internal, single-page paths are allowed.
  if (typeof value === "string") {
    const match = /^\/(?:test\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/report)?|tests\/payment\/[a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(value);
    if (match?.[0] === value) return value;
  }

  return "/my-purchases";
}
