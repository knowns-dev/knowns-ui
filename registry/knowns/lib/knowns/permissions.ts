/** @registry name="permissions" type="lib" title="Permission model" description="Shared types for roles and permissions (Permission, PermissionGroup, Role) and pure helpers: applyToggle follows dependencies both ways, diffPermissions gives what was added and removed, summarizePermissions writes a one-line summary. Used by Role Picker and Permission Matrix, and safe to run on a server." */

export type PermissionId = string;

export interface Permission {
  id: PermissionId;
  label: string;
  description?: string;
  /** Ids this permission needs; granting it grants these, revoking one of these revokes it. */
  dependsOn?: PermissionId[];
}

export interface PermissionGroup {
  id: string;
  label: string;
  description?: string;
  permissions: Permission[];
}

export interface Role {
  id: string;
  name: string;
  description?: string;
  builtIn?: boolean;
  memberCount?: number;
  /** Permission ids this role has (used by compare mode, "Start from" and the picker's summary line). */
  permissions?: PermissionId[];
  disabled?: boolean;
  disabledReason?: string;
}

export interface ToggleResult {
  next: PermissionId[];
  /** Granted because the toggled permission needs them (catalog order). */
  alsoGranted: PermissionId[];
  /** Revoked because they need the toggled permission (catalog order). */
  alsoRevoked: PermissionId[];
}

/** Every permission of the catalog, in catalog order. A repeated id keeps its first entry. */
export function flattenCatalog(catalog: PermissionGroup[]): Permission[] {
  const seen = new Set<PermissionId>();
  const out: Permission[] = [];
  for (const g of catalog)
    for (const p of g.permissions)
      if (!seen.has(p.id)) {
        seen.add(p.id);
        out.push(p);
      }
  return out;
}

/** Ids `start` needs, directly or through others (not `start` itself). Unknown ids are skipped; cycles end. */
export function requiredBy(catalog: PermissionGroup[], start: PermissionId): PermissionId[] {
  const byId = new Map(flattenCatalog(catalog).map((p) => [p.id, p]));
  const seen = new Set<PermissionId>([start]);
  const stack = [...(byId.get(start)?.dependsOn ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id) || !byId.has(id)) continue;
    seen.add(id);
    stack.push(...(byId.get(id)?.dependsOn ?? []));
  }
  seen.delete(start);
  return order(catalog, seen);
}

/** Ids that need `start`, directly or through others (not `start` itself). Cycles end. */
export function dependentsOf(catalog: PermissionGroup[], start: PermissionId): PermissionId[] {
  const users = new Map<PermissionId, PermissionId[]>();
  for (const p of flattenCatalog(catalog))
    for (const d of p.dependsOn ?? []) {
      const list = users.get(d);
      if (list) list.push(p.id);
      else users.set(d, [p.id]);
    }
  const seen = new Set<PermissionId>([start]);
  const stack = [...(users.get(start) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(users.get(id) ?? []));
  }
  seen.delete(start);
  return order(catalog, seen);
}

/** The ids in catalog order. */
function order(catalog: PermissionGroup[], ids: Set<PermissionId>): PermissionId[] {
  return flattenCatalog(catalog)
    .map((p) => p.id)
    .filter((id) => ids.has(id));
}

/**
 * Grant or revoke one permission and follow the dependencies. Granting also grants everything it needs;
 * revoking also revokes everything that needs it. Cycles are safe. `next` keeps the order of `value`
 * (duplicates dropped) with new ids appended in catalog order. Ids not in the catalog are kept as they are.
 */
export function applyToggle(catalog: PermissionGroup[], value: PermissionId[], id: PermissionId, granted: boolean): ToggleResult {
  const had = new Set(value);
  const base = [...had];
  if (granted) {
    const alsoGranted = requiredBy(catalog, id).filter((d) => !had.has(d));
    const add = new Set(had.has(id) ? alsoGranted : [id, ...alsoGranted]);
    const known = new Set(flattenCatalog(catalog).map((p) => p.id));
    return { next: [...base, ...order(catalog, add), ...[...add].filter((a) => !known.has(a))], alsoGranted, alsoRevoked: [] };
  }
  const alsoRevoked = dependentsOf(catalog, id).filter((d) => had.has(d));
  const drop = new Set([id, ...alsoRevoked]);
  return { next: base.filter((v) => !drop.has(v)), alsoGranted: [], alsoRevoked };
}

/** What `after` added to `before` and what it removed, each in its own order, without duplicates. */
export function diffPermissions(before: PermissionId[], after: PermissionId[]): { added: PermissionId[]; removed: PermissionId[] } {
  const b = new Set(before);
  const a = new Set(after);
  return { added: [...a].filter((id) => !b.has(id)), removed: [...b].filter((id) => !a.has(id)) };
}

/** The label of a permission, or its id when the catalog does not have it. */
export function permissionLabel(catalog: PermissionGroup[], id: PermissionId): string {
  for (const g of catalog) for (const p of g.permissions) if (p.id === id) return p.label;
  return id;
}

/**
 * One line for a role: "All 56 permissions", "No permissions", or the strongest grants (the ones no other
 * granted permission needs, in catalog order) and how many more: "Edit any issue, Manage labels +12".
 */
export function summarizePermissions(catalog: PermissionGroup[], ids: PermissionId[], max = 2): string {
  const all = flattenCatalog(catalog);
  const has = new Set(ids);
  const held = all.filter((p) => has.has(p.id));
  if (held.length === 0) return "No permissions";
  if (held.length === all.length) return `All ${all.length} permissions`;
  const needed = new Set(held.flatMap((p) => p.dependsOn ?? []));
  const top = held.filter((p) => !needed.has(p.id)).slice(0, max);
  const shown = top.length ? top : held.slice(0, max);
  const more = held.length - shown.length;
  return shown.map((p) => p.label).join(", ") + (more > 0 ? ` +${more}` : "");
}
