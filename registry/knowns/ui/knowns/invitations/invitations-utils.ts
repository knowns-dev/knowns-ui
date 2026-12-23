interface Invitation {
  roleId: string;
  id: string;
  /** Unix milliseconds */
  expiresAt: number;
  createdAt: number;
  revoked?: boolean;
}

export interface EmailInvitation extends Invitation {
  kind: "email";
  email: string;
  name?: string;
  src?: string;
  acceptedAt?: number;
}

export interface InviteLink extends Invitation {
  kind: "link";
  url: string;
}
export type Invite = EmailInvitation | InviteLink;
export type InviteStatus = "Accepted" | "Revoked" | "Expired" | "Active" | "Pending" | "Limit reached";
export function inviteStatus(item: Invite, now: number): InviteStatus {
  if (item.kind === "email" && item.acceptedAt != null) return "Accepted";
  if (item.revoked) return "Revoked";
  if (!(item.expiresAt > now)) return "Expired";
  if (item.kind === "link") return "Active";
  return "Pending";
}

export function statusTone(status: InviteStatus): "success" | "warning" | "danger" | "neutral" {
  if (status === "Accepted" || status === "Active") return "success";
  if (status === "Pending" || status === "Limit reached") return "warning";
  if (status === "Revoked") return "danger";
  return "neutral";
}

const HUES = ["var(--kn-accent, var(--primary))", "#d97706", "#0d9488", "#3b82f6", "#7c3aed"] as const;
export function avatarHue(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return HUES[Math.abs(hash) % HUES.length];
}

export function recipients(input: string) {
  const seen = new Set<string>();
  return input.split(/[\s,;]+/).filter((email) => {
    const key = email.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function validEmail(email: string) {
  const [local = "", domain, ...rest] = email.split("@");
  return (
    !rest.length &&
    !!domain &&
    email.length <= 254 &&
    local.length <= 64 &&
    /^[^\s@,;<>.]+(?:\.[^\s@,;<>.]+)*$/.test(local) &&
    domain.includes(".") &&
    domain.split(".").every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))
  );
}

export function positiveInteger(value: string) {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export function relativeExpiry(expiresAt: number, now: number) {
  const ms = expiresAt - now;
  const [unit, scale] =
    Math.abs(ms) >= 86400000
      ? (["day", 86400000] as const)
      : Math.abs(ms) >= 3600000
        ? (["hour", 3600000] as const)
        : (["minute", 60000] as const);
  const n = Math.max(1, ms > 0 ? Math.ceil(ms / scale) : Math.floor(-ms / scale));
  return new Intl.RelativeTimeFormat("en").format(ms > 0 ? n : -n, unit);
}

/** Keep results in input order. A sync throw is a failed recipient too. */
export async function sendInvitations(emails: string[], send: (email: string) => Promise<void>) {
  const results = await Promise.allSettled(emails.map(async (email) => send(email)));
  return emails.filter((_, i) => results[i]?.status === "rejected");
}
