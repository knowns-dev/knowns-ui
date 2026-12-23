"use client";
/** @registry name="invitations" type="ui" title="Invitations" description="Send single-use email invitations, choose workspace roles, copy reusable links and review invitation status." */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn, writeClipboard } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle } from "@/registry/knowns/lib/knowns/motion";
import { RolePicker, type Role } from "../role-picker";
import { Button } from "../button";
import { SegmentedControl } from "../segmented-control";
import { Avatar } from "../avatar";
import { Badge } from "../badge";
import { Pagination, pageCountOf } from "../pagination";
import { avatarHue, inviteStatus, recipients, relativeExpiry, sendInvitations, statusTone, validEmail, type Invite } from "./invitations-utils";
export type { Invite, EmailInvitation, InviteLink } from "./invitations-utils";
export interface InvitationsProps {
  roles: Role[];
  invitations: Invite[];
  onSend: (input: { email: string; roleId: string }) => Promise<void>;
  onCreateLink: (input: { roleId: string }) => Promise<string>;
  defaultMethod?: "email" | "link";
  /** Invitations shown per page when the list grows beyond one page. Default 8. */
  pageSize?: number;
  className?: string;
}
const paths = {
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M4 12l5 5 11-11",
  copy: "M9 9h12v12H9z M15 6V3H3v12h3",
  send: "M3 10l18-7-7 18-3-8z M11 13L21 3",
  folder: "M3 5h7l2 2h9v12H3z",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  plus: "M12 4v16M4 12h16",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-3.5-3.5",
};
export function Icon({ name, size = 16, className }: { name: keyof typeof paths; size?: number; className?: string }) {
  return (
    <svg
      key={name}
      data-kn-m={name === "check" ? "pop" : undefined}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <path d={paths[name]} vectorEffect={name === "down" ? "non-scaling-stroke" : undefined} />
    </svg>
  );
}

const field = "rounded-[9px] px-2 py-1.5 text-[13px] outline-none ring-1 ring-inset ring-border focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring";
const subtle = "text-[12px] text-muted-foreground";
const danger = "text-red-700 dark:text-red-300";
const success = "text-emerald-700 dark:text-emerald-300";
const enabled = (roles: Role[], id: string) => roles.some((r) => r.id === id && !r.disabled);
const roleName = (roles: Role[], id: string) => roles.find((r) => r.id === id)?.name ?? id;

export function useInvitationDraft() {
  const [chips, setChips] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const editor = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [created, setCreated] = useState<string>();
  const [copied, setCopied] = useState<string>();
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(undefined), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const emails = recipients([...chips, input].join(" "));
  const invalid = emails.some((e) => !validEmail(e));
  async function run(key: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(key);
    setNotice("");
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
      setNotice(
        key.startsWith("copy:") ? "Copy failed. Select the URL to copy it manually." : "Could not update invitations. Please try again.",
      );
    } finally {
      setBusy("");
    }
  }
  function copy(id: string, url: string) {
    void run("copy:" + id, async () => {
      await writeClipboard(url);
      setCopied(id);
      setNotice("Link copied");
    });
  }
  function submit(link: boolean, allowed: boolean, send: (email: string) => Promise<void>, create: () => Promise<string>) {
    if (!allowed || (!link && (!emails.length || invalid))) return;
    void run("submit", async () => {
      if (link) {
        setCreated(await create());
        setNotice("Link created");
        return;
      }
      const left = await sendInvitations(emails, send);
      setChips(left);
      setInput("");
      setFailed(!!left.length);
      setNotice(
        left.length
          ? left.length + " failed. Retry the remaining addresses."
          : emails.length === 1
            ? "Invitation sent"
            : emails.length + " invitations sent",
      );
    });
  }

  return {
    submit,
    chips,
    setChips,
    input,
    setInput,
    editor,
    busy,
    failed,
    setFailed,
    notice,
    setNotice,
    created,
    setCreated,
    copied,
    emails,
    invalid,
    run,
    copy,
  };
}

export function InvitationComposer({
  composer,
  method,
  onMethod,
  roles,
  roleId,
  onRole,
  ready,
  submit,
  allowed,
  children,
}: {
  composer: ReturnType<typeof useInvitationDraft>;
  method: string;
  onMethod: (method: string) => void;
  roles: Role[];
  roleId: string;
  onRole: (id: string) => void;
  ready?: { id: string; url: string };
  submit: () => void;
  allowed: boolean;
  children: ReactNode;
}) {
  const link = method === "link";
  const { busy, copied, copy, emails, invalid, chips, setChips, input, setInput, editor, setNotice } = composer;
  function commit(text: string) {
    setNotice("");
    setChips((old) => recipients([...old, text].join(" ")));
    setInput("");
  }
  return (
    <>
      <MotionStyle />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <h3 className="text-[16px] font-semibold">Invitations</h3>
        <SegmentedControl
          size="sm"
          aria-label="Invitation method"
          disabled={!!busy}
          value={method}
          onValueChange={onMethod}
          options={[
            { value: "email", label: "Email invite", icon: <Icon name="mail" /> },
            { value: "link", label: "Open link", icon: <Icon name="link" /> },
          ]}
        />
      </div>
      <fieldset disabled={!!busy} className="min-w-0 border-b px-4 py-2.5">
        <div className={cn("grid grid-cols-2 items-start gap-2 @min-[560px]:flex", ready && "grid-cols-[minmax(0,1fr)_auto]")}>
          <div
            className={cn(
              field,
              "flex min-h-9 min-w-0 flex-1 flex-wrap items-center gap-1.5 py-1 px-2 @min-[560px]:pr-1",
              !ready && "col-span-2",
            )}
          >
            {link ? (
              <>
                <Icon name="link" />
                {ready ? (
                  <input aria-label="New invite link" readOnly value={ready.url} className="min-w-0 flex-1" onFocus={(e) => e.target.select()} />
                ) : (
                  <span className="min-w-32 flex-1 text-muted-foreground">Anyone with the link can join.</span>
                )}
              </>
            ) : (
              <div className="flex min-w-0 grow basis-32 flex-wrap items-center gap-1">
                {chips.map((email) => {
                  const valid = validEmail(email);
                  return (
                    <Badge
                      key={email}
                      size="md"
                      shape="pill"
                      tone={valid ? "neutral" : "danger"}
                      dot={!valid}
                      disabled={!!busy}
                      icon={
                        valid ? (
                          <Avatar size="xs" shape="circle" label={email} hue={avatarHue(email)} decorative className="text-[8px]" />
                        ) : undefined
                      }
                      removeLabel={"Remove " + email}
                      onRemove={() => {
                        setChips(chips.filter((e) => e !== email));
                        setNotice("");
                        editor.current?.focus();
                      }}
                      className="max-w-full"
                    >
                      <span className="truncate">{email}</span>
                    </Badge>
                  );
                })}
                <input
                  ref={editor}
                  className={cn("min-w-20 flex-1 bg-transparent px-1 py-0 outline-none", chips.length > 0 && !input && "@max-[560px]:min-w-6")}
                  aria-label="Email addresses"
                  aria-invalid={invalid}
                  placeholder={chips.length ? "" : "Add email addresses"}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setNotice("");
                  }}
                  onPaste={(e) => {
                    const s = e.clipboardData.getData("text");
                    if (/[,;\s]/.test(s)) {
                      e.preventDefault();
                      commit(input + " " + s);
                    }
                  }}
                  onBlur={() => {
                    if (input.trim()) commit(input);
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (["Enter", ",", ";", " "].includes(e.key)) {
                      e.preventDefault();
                      commit(input);
                    }
                    if (e.key === "Backspace" && !input && chips.length) {
                      e.preventDefault();
                      setInput(chips.at(-1) ?? "");
                      setChips(chips.slice(0, -1));
                    }
                  }}
                />
              </div>
            )}
          </div>
          {!ready && (
            <RolePicker
              roles={roles}
              value={roleId}
              disabled={!!busy}
              size="md"
              className="h-9 w-full min-w-0 @min-[560px]:w-[116px] shrink-0"
              aria-label="Workspace role"
              onValueChange={(id) => {
                if (id) onRole(id);
              }}
            />
          )}
          {ready ? (
            <Button
              size="md"
              className="h-9 shrink-0 @min-[560px]:w-[132px]"
              onClick={() => copy(ready.id, ready.url)}
              icon={<Icon name={copied === ready.id ? "check" : "copy"} />}
            >
              {copied === ready.id ? "Copied" : "Copy link"}
            </Button>
          ) : (
            <Button
              size="md"
              className="h-9 shrink-0 @min-[560px]:w-[132px]"
              loading={busy === "submit"}
              disabled={!allowed || (!link && (invalid || !emails.length))}
              onClick={submit}
              icon={<Icon name={link ? "plus" : "send"} />}
            >
              {link ? "Create link" : emails.length ? "Send " + emails.length : "Send invites"}
            </Button>
          )}
        </div>
        {children}
      </fieldset>
    </>
  );
}
export function Invitations({ roles, invitations, onSend, onCreateLink, defaultMethod = "email", pageSize = 8, className }: InvitationsProps) {
  const [method, setMethod] = useState<string>(defaultMethod);
  const link = method === "link";
  const [page, setPage] = useState(1);
  const [selection, select] = useState<Record<string, string>>({});
  const roleId = selection[method] ?? roles.find((r) => !r.disabled)?.id ?? "";
  const allowed = enabled(roles, roleId);
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    const now = Date.now();
    const until = invitations.reduce((ms, item) => (item.expiresAt > time ? Math.min(ms, item.expiresAt - now) : ms), time + 60000 - now);
    const timer = setTimeout(() => setTime(Date.now()), until);
    return () => clearTimeout(timer);
  }, [invitations, time]);
  const composer = useInvitationDraft();
  const { busy, failed, notice, setNotice, created, setCreated, copied, invalid, copy } = composer;
  const list = invitations.filter((i) => i.kind === method).sort((a, b) => b.createdAt - a.createdAt);
  const perPage = Math.max(1, pageSize);
  const safePage = Math.min(page, pageCountOf(list.length, perPage));
  const visible = list.slice((safePage - 1) * perPage, safePage * perPage);
  const active = list.find((i) => i.id === created && inviteStatus(i, time) === "Active");
  const ready = active?.kind === "link" ? active : undefined;
  return (
    <div className={cn("@container w-full min-w-0 rounded-2xl border bg-card text-[13px] text-card-foreground [--avatar-ring:var(--card)]", className)}>
      <InvitationComposer
        composer={composer}
        method={method}
        onMethod={(v) => {
          setMethod(v);
          setPage(1);
          setNotice("");
        }}
        roles={roles}
        roleId={roleId}
        onRole={(id) => select((old) => ({ ...old, [method]: id }))}
        ready={ready}
        submit={() => {
          setPage(1);
          composer.submit(
            link,
            allowed,
            (email) => onSend({ roleId, email }),
            () => onCreateLink({ roleId }),
          );
        }}
        allowed={allowed}
      >
        <div className="flex flex-wrap items-center gap-1 empty:hidden">
          {ready && (
            <Button
              size="xs"
              variant="ghost"
              className="mt-1"
              onClick={() => {
                setCreated(undefined);
                setNotice("");
              }}
            >
              Create another link
            </Button>
          )}
          {notice && (
            <span className={cn("mt-1 text-[12px]", failed ? danger : success)} role="status">
              {notice}
            </span>
          )}
        </div>
        {(!allowed || (!link && invalid)) && (
          <p role="alert" className={cn(danger, "mt-1")}>
            {!allowed ? "Choose an available role." : "Correct or remove invalid addresses."}
          </p>
        )}
      </InvitationComposer>
      <div className="px-4 pb-1">
        <div className="flex items-center justify-between gap-2 pt-3 pb-1">
          <h4 className="flex items-center gap-2 text-[14px] font-semibold">
            {link ? "Invite links" : "Email invitations"}
            <Badge size="sm" shape="pill">
              {list.length}
            </Badge>
          </h4>
          <span className={subtle}>Newest first</span>
        </div>
        {!list.length && (
          <p className="pb-5 text-muted-foreground">
            {link ? "Create a link above to share access." : "Invitations will appear here after you send them."}
          </p>
        )}
        <ul className="divide-y">
          {visible.map((item) => {
            const status = inviteStatus(item, time);
            const email = item.kind === "email";
            const meta =
              status === "Active" || status === "Pending"
                ? "Expires " + relativeExpiry(item.expiresAt, time)
                : email && status === "Accepted" && item.acceptedAt != null
                  ? "Joined " + relativeExpiry(item.acceptedAt, time)
                  : status === "Revoked"
                    ? "Access withdrawn"
                    : "Expired " + relativeExpiry(item.expiresAt, time);
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 py-2.5">
                {email ? (
                  <Avatar
                    size="md"
                    shape="circle"
                    label={item.name ?? item.email}
                    src={item.src}
                    hue={avatarHue(item.email)}
                    verified={status === "Accepted"}
                    decorative
                  />
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                    <Icon name="link" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  {email ? (
                    <span className="block truncate font-medium">{item.name ?? item.email}</span>
                  ) : status === "Active" ? (
                    <input
                      aria-label="Invite URL"
                      className="w-full truncate bg-transparent font-medium"
                      readOnly
                      value={item.url}
                      onFocus={(e) => e.target.select()}
                    />
                  ) : (
                    <span className="font-medium">Open link</span>
                  )}
                  <div className={cn(subtle, "truncate")}>
                    {email && item.name ? item.email + " · " + meta : meta}
                  </div>
                </div>
                <div className="flex w-full shrink-0 items-center gap-1.5 pl-10.5 @min-[500px]:ml-auto @min-[500px]:w-auto @min-[500px]:pl-0">
                  <Badge size="sm" variant="outline">
                    {roleName(roles, item.roleId)}
                  </Badge>
                  <Badge size="sm" shape="pill" dot tone={statusTone(status)}>
                    {status}
                  </Badge>
                  {!email && status === "Active" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto @min-[500px]:ml-0"
                      disabled={!!busy}
                      onClick={() => copy(item.id, item.url)}
                      icon={<Icon name={copied === item.id ? "check" : "copy"} />}
                    >
                      {copied === item.id ? "Copied" : "Copy"}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {list.length > perPage && (
          <div className="border-t py-2.5">
            <Pagination
              size="sm"
              variant="compact"
              noun={link ? "links" : "invitations"}
              page={safePage}
              total={list.length}
              pageSize={perPage}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
