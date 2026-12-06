"use client";

import React, { useEffect, useState } from "react";
import { Save, UserPlus, Loader2, Shield } from "lucide-react";
import {
  apiFetch,
  formatEnumLabel,
} from "@/components/agency/agency-utils";
import { StatusBadge } from "@/components/agency/StatusBadge";

const AGENCY_ROLES = [
  "OWNER",
  "ADMIN",
  "PROJECT_MANAGER",
  "TEAM_MEMBER",
  "FINANCE",
] as const;

type AgencyRoleValue = (typeof AGENCY_ROLES)[number];

interface AgencyMembershipItem {
  id: string;
  roles: string[];
  isActive: boolean;
  user: {
    id: string;
    name?: string | null;
    email: string;
  };
}

interface AgencySettings {
  id: string;
  name: string;
  slug: string;
  defaultCurrency: string;
  website?: string | null;
  memberships?: AgencyMembershipItem[];
  invites?: Array<{
    id: string;
    email: string;
    roles: string[];
  }>;
}

function unwrapAgency(
  res: AgencySettings | { agency?: AgencySettings }
): AgencySettings {
  if (res && typeof res === "object" && "agency" in res && res.agency) {
    return res.agency;
  }
  return res as AgencySettings;
}

export default function SettingsPage() {
  const [agency, setAgency] = useState<AgencySettings | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("PROJECT_MANAGER");
  const [inviting, setInviting] = useState(false);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function fetchAgency(isActive?: () => boolean) {
    const res = await apiFetch<AgencySettings | { agency?: AgencySettings }>("/api/agency");
    if (isActive && !isActive()) return;
    const data = unwrapAgency(res);
    setAgency(data);
    setName(data.name ?? "");
    setCurrency(data.defaultCurrency ?? "INR");
    setWebsite(data.website ?? "");
  }

  useEffect(() => {
    let active = true;
    fetchAgency(() => active)
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((session: { user?: { id?: string } | null } | null) => {
        if (active && session?.user?.id) {
          setCurrentUserId(session.user.id);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<AgencySettings | { agency?: AgencySettings }>("/api/agency", {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          defaultCurrency: currency,
          website: website.trim() || undefined,
        }),
      });
      const updated = unwrapAgency(res);
      setAgency((prev) => (prev ? { ...prev, ...updated } : updated));
      setName(updated.name ?? "");
      setCurrency(updated.defaultCurrency ?? "INR");
      setWebsite(updated.website ?? "");
      setNotice("Agency settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (inviting || !inviteEmail.trim()) return;
    setInviting(true);
    setError(null);
    setNotice(null);
    try {
      const invitedAddress = inviteEmail.trim();
      await apiFetch("/api/agency/invites", {
        method: "POST",
        body: JSON.stringify({
          email: invitedAddress,
          roles: [inviteRole],
        }),
      });
      await fetchAgency();
      setNotice(`Team invite sent to ${invitedAddress}.`);
      setInviteEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send team invite.");
    } finally {
      setInviting(false);
    }
  }

  async function handleToggleMemberRole(
    member: AgencyMembershipItem,
    role: AgencyRoleValue
  ) {
    if (updatingMemberId) return;
    const hasRole = member.roles.includes(role);
    const nextRoles = hasRole
      ? member.roles.filter((r) => r !== role)
      : [...member.roles, role];
    if (nextRoles.length === 0) return;

    setUpdatingMemberId(member.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ membership?: AgencyMembershipItem }>(
        "/api/agency/members",
        {
          method: "PATCH",
          body: JSON.stringify({
            membershipId: member.id,
            roles: nextRoles,
          }),
        }
      );
      const updated = res?.membership;
      setAgency((prev) =>
        prev
          ? {
              ...prev,
              memberships: (prev.memberships ?? []).map((m) =>
                m.id === member.id
                  ? { ...m, roles: updated?.roles ?? nextRoles }
                  : m
              ),
            }
          : prev
      );
      setNotice(
        `Updated roles for ${member.user.name || member.user.email}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update member roles."
      );
    } finally {
      setUpdatingMemberId(null);
    }
  }

  async function handleToggleMemberActive(member: AgencyMembershipItem) {
    if (updatingMemberId) return;
    if (currentUserId && member.user.id === currentUserId) return;

    const nextActive = !member.isActive;
    setUpdatingMemberId(member.id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ membership?: AgencyMembershipItem }>(
        "/api/agency/members",
        {
          method: "PATCH",
          body: JSON.stringify({
            membershipId: member.id,
            isActive: nextActive,
          }),
        }
      );
      const updated = res?.membership;
      setAgency((prev) =>
        prev
          ? {
              ...prev,
              memberships: (prev.memberships ?? []).map((m) =>
                m.id === member.id
                  ? { ...m, isActive: updated?.isActive ?? nextActive }
                  : m
              ),
            }
          : prev
      );
      setNotice(
        `${member.user.name || member.user.email} has been ${
          nextActive ? "activated" : "deactivated"
        }.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update member status."
      );
    } finally {
      setUpdatingMemberId(null);
    }
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-xl border border-subtle bg-surface" />;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Agency Settings</h1>
        <p className="text-sm text-muted">
          Manage agency profile, billing currency, and team roles.
        </p>
      </header>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-border bg-emerald-bg p-4 text-sm text-emerald-text">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="agency-profile-heading"
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
        >
          <h2 id="agency-profile-heading" className="text-base font-semibold text-ink">
            Agency Profile
          </h2>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div>
              <label htmlFor="agency-name" className="block text-xs font-medium text-muted mb-1">
                Agency Name <span className="text-rose-text">*</span>
              </label>
              <input
                id="agency-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="agency-currency" className="block text-xs font-medium text-muted mb-1">
                Default Currency
              </label>
              <select
                id="agency-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="INR">INR (Indian Rupee)</option>
                <option value="USD">USD (US Dollar)</option>
                <option value="EUR">EUR (Euro)</option>
                <option value="GBP">GBP (British Pound)</option>
              </select>
            </div>

            <div>
              <label htmlFor="agency-website" className="block text-xs font-medium text-muted mb-1">
                Website
              </label>
              <input
                id="agency-website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://cenvora.co.in"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
              ) : (
                <Save className="h-4 w-4" aria-hidden={true} />
              )}
              <span>{saving ? "Saving..." : "Save Profile"}</span>
            </button>
          </form>
        </section>

        <section
          aria-labelledby="team-members-heading"
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand-primary" aria-hidden={true} />
            <h2 id="team-members-heading" className="text-base font-semibold text-ink">
              Team &amp; Permissions
            </h2>
          </div>

          <form onSubmit={handleInviteMember} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="invite-member-email" className="block text-xs font-medium text-muted mb-1">
                  Teammate Email
                </label>
                <input
                  id="invite-member-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@agency.com"
                  className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
              </div>
              <div>
                <label htmlFor="invite-member-role" className="block text-xs font-medium text-muted mb-1">
                  Role
                </label>
                <select
                  id="invite-member-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <option value="ADMIN">Admin</option>
                  <option value="PROJECT_MANAGER">Project Manager</option>
                  <option value="TEAM_MEMBER">Team Member</option>
                  <option value="FINANCE">Finance</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={inviting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {inviting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden={true} />
              )}
              <span>Invite Team Member</span>
            </button>
          </form>

          <ul className="divide-y divide-subtle pt-2">
            {(agency?.memberships ?? []).map((m) => {
              const isSelf = Boolean(currentUserId && m.user.id === currentUserId);
              const isUpdating = updatingMemberId === m.id;
              return (
                <li key={m.id} className="space-y-3 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">
                          {m.user.name || m.user.email}
                        </p>
                        {isSelf ? (
                          <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                            You
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted">{m.user.email}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={m.isActive ? "ACTIVE" : "INACTIVE"}
                        label={m.isActive ? "Active" : "Deactivated"}
                        toneOverride={m.isActive ? "emerald" : "neutral"}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleMemberActive(m)}
                        disabled={isSelf || isUpdating}
                        title={
                          isSelf
                            ? "You cannot deactivate your own membership"
                            : m.isActive
                              ? "Deactivate member"
                              : "Activate member"
                        }
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                          m.isActive
                            ? "border-rose-border bg-rose-bg text-rose-text hover:bg-rose-bg/80"
                            : "border-emerald-border bg-emerald-bg text-emerald-text hover:bg-emerald-bg/80"
                        }`}
                      >
                        {isUpdating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                        ) : m.isActive ? (
                          "Deactivate"
                        ) : (
                          "Activate"
                        )}
                      </button>
                    </div>
                  </div>

                  <fieldset className="flex flex-wrap gap-2">
                    <legend className="sr-only">
                      Roles for {m.user.name || m.user.email}
                    </legend>
                    {AGENCY_ROLES.map((role) => {
                      const checked = m.roles.includes(role);
                      const isLastRole = checked && m.roles.length === 1;
                      return (
                        <label
                          key={role}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-within:ring-2 focus-within:ring-brand-primary ${
                            isUpdating || isLastRole
                              ? "cursor-not-allowed opacity-70"
                              : "cursor-pointer"
                          } ${
                            checked
                              ? "border-brand-border bg-brand-subtle text-brand-primary"
                              : "border-subtle bg-canvas text-muted hover:bg-subtle hover:text-ink"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isUpdating || isLastRole}
                            onChange={() => handleToggleMemberRole(m, role)}
                            className="h-4 w-4 rounded border-subtle text-brand-primary focus:ring-brand-primary"
                          />
                          <span>{formatEnumLabel(role)}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                </li>
              );
            })}
          </ul>

          {(agency?.invites ?? []).length > 0 ? (
            <div className="border-t border-subtle pt-3 space-y-2">
              <p className="text-xs font-semibold text-muted">Pending Invites</p>
              <ul className="divide-y divide-subtle">
                {(agency?.invites ?? []).map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="truncate text-xs text-ink">{inv.email}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {inv.roles.map((r) => (
                        <StatusBadge
                          key={r}
                          status={r}
                          label={formatEnumLabel(r)}
                          toneOverride="brand"
                        />
                      ))}
                      <StatusBadge status="PENDING" label="Invited" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
