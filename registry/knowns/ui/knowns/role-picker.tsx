"use client";
/** @registry name="role-picker" type="ui" title="Role picker" description="Pick one role from a list: built-in roles first, then custom ones, each with a one-line permission summary and member count, disabled roles with their reason, search from seven roles and an optional none entry." */

/**
 * A Combobox for roles. Built-in roles are listed first, then custom ones (with small headers when both kinds
 * exist). Each option shows a second line: the role's strongest permissions from `catalog` (or its description)
 * and how many members have it. A disabled role stays in the list with its reason as the second line. The
 * optional `noneOption` comes first and picks null. Keyboard, search and the popup are the Combobox's.
 */
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { summarizePermissions, type PermissionGroup, type Role } from "@/registry/knowns/lib/knowns/permissions";
import { Combobox, type ComboboxOption } from "./combobox";

export type { Permission, PermissionGroup, PermissionId, Role } from "@/registry/knowns/lib/knowns/permissions";

export interface RolePickerProps {
  roles: Role[];
  value: string | null;
  onValueChange: (id: string | null) => void;
  /** An extra first entry, e.g. "Workspace default" or "No project role"; picking it gives null. */
  noneOption?: { label: string; description?: string };
  /** The catalog, to show a short permission summary per role ("Edit any issue, manage labels +12"). */
  catalog?: PermissionGroup[];
  /** sm (28px) for table rows, md (32px) for forms. Default "md". */
  size?: "sm" | "md";
  disabled?: boolean;
  /** Default "Pick a role". */
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
}

/** The value the none entry carries inside the Combobox; never a role id. */
export const NONE_VALUE = "\u0000none";

/** Searching turns on from this many entries. */
export const SEARCH_FROM = 7;

const members = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

/** The second line of a role: its reason when disabled, else the summary (or description) and the member count. */
export function roleLine(role: Role, catalog?: PermissionGroup[]): string | undefined {
  if (role.disabled && role.disabledReason) return role.disabledReason;
  const what = catalog && role.permissions ? summarizePermissions(catalog, role.permissions) : role.description;
  const parts = [what, role.memberCount !== undefined ? members(role.memberCount) : undefined].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join(" · ") : undefined;
}

/** Combobox options: the none entry, then built-in roles, then custom ones. Groups only when both kinds exist. */
export function roleOptions(roles: Role[], catalog?: PermissionGroup[], noneOption?: RolePickerProps["noneOption"]): ComboboxOption[] {
  const builtIn = roles.filter((r) => r.builtIn);
  const custom = roles.filter((r) => !r.builtIn);
  const grouped = builtIn.length > 0 && custom.length > 0;
  const toOption = (r: Role, group: string): ComboboxOption => ({
    value: r.id,
    label: r.name,
    description: roleLine(r, catalog),
    keywords: r.description,
    disabled: r.disabled,
    group: grouped ? group : undefined,
  });
  return [
    ...(noneOption ? [{ value: NONE_VALUE, label: noneOption.label, description: noneOption.description }] : []),
    ...builtIn.map((r) => toOption(r, "Built-in")),
    ...custom.map((r) => toOption(r, "Custom")),
  ];
}

export function RolePicker({ roles, value, onValueChange, noneOption, catalog, size = "md", disabled, placeholder = "Pick a role", "aria-label": ariaLabel, className }: RolePickerProps) {
  const options = roleOptions(roles, catalog, noneOption);
  const current = value === null ? (noneOption ? NONE_VALUE : null) : value;
  return (
    <Combobox
      options={options}
      value={current}
      onValueChange={(v) => onValueChange(v === NONE_VALUE ? null : v)}
      searchable={options.length >= SEARCH_FROM}
      emptyText="No role matches"
      size={size}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      dialogTitle={ariaLabel ?? "Role"}
      className={cn(size === "sm" ? "w-40" : "w-full", className)}
      popupClassName="min-w-[300px]"
    />
  );
}

export default RolePicker;
