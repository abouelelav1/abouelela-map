/**
 * Admin roles, mirroring `public.admin_role` in `supabase/migrations/001_v1_schema.sql`.
 * The database is the authority (RLS + `is_admin()`); these capabilities only decide what the
 * dashboard shows, so the UI never offers an action the database would refuse.
 */
export const ADMIN_ROLES = ['super_admin', 'content_editor'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const CAPABILITIES = ['content.read', 'content.write', 'content.publish', 'audit.read', 'admins.manage'] as const;
export type Capability = (typeof CAPABILITIES)[number];

/**
 * - Game-knowledge and partner tables accept writes from any admin (`is_admin()` policies).
 * - `audit_logs` is readable by any admin; rows only come from triggers.
 * - `admin_roles` insert / update / delete is limited to `super_admin`.
 */
export const ROLE_CAPABILITIES: Record<AdminRole, readonly Capability[]> = {
  super_admin: ['content.read', 'content.write', 'content.publish', 'audit.read', 'admins.manage'],
  content_editor: ['content.read', 'content.write', 'content.publish', 'audit.read'],
};

export function parseAdminRole(value: unknown): AdminRole | null {
  return typeof value === 'string' && (ADMIN_ROLES as readonly string[]).includes(value) ? (value as AdminRole) : null;
}

export function can(role: AdminRole | null, capability: Capability): boolean {
  return role !== null && ROLE_CAPABILITIES[role].includes(capability);
}
