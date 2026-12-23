export function accountsEnabled() {
  return Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}
export function storageEnabled() {
  return Boolean(process.env.TURSO_ORG && process.env.TURSO_API_TOKEN && process.env.TURSO_GROUP_AUTH_TOKEN);
}
