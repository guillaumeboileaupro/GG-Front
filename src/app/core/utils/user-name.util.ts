export type UserNameLike = {
  firstName?: string;
  lastName?: string;
  displayName?: string;
  username?: string;
  email?: string;
};

export function buildUserFullName(user?: UserNameLike | null, missingLabel = "") {
  if (!user) return missingLabel;
  const first = (user.firstName || "").trim();
  const last = (user.lastName || "").trim();
  if (first) {
    const full = [first, last].filter(Boolean).join(" ").trim();
    return full || first;
  }
  const fallback = (user.displayName || user.username || user.email || "").trim();
  return fallback || missingLabel;
}

export function buildUserInitial(user?: UserNameLike | null, missingLabel?: string) {
  const label = buildUserFullName(user, missingLabel);
  return label ? label[0].toUpperCase() : "?";
}
