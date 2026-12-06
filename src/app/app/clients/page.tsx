"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Plus, Search, Building2, Mail, Phone, Loader2, ArrowRight } from "lucide-react";
import { apiFetch, unwrapEntity } from "@/components/agency/agency-utils";
import { StatusBadge } from "@/components/agency/StatusBadge";

interface ClientItem {
  id: string;
  name: string;
  companyName: string;
  email: string;
  phone?: string | null;
  status: string;
  _count?: {
    projects?: number;
  };
}

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadClients() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ClientItem[] | { clients: ClientItem[] }>("/api/clients");
      setClients(Array.isArray(res) ? res : res?.clients ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load clients.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClients();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [clients, search]);

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await apiFetch<ClientItem | { client: ClientItem }>("/api/clients", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
        }),
      });
      const created = unwrapEntity(res, "client");
      setClients((prev) => [created, ...prev]);
      setName("");
      setCompanyName("");
      setEmail("");
      setPhone("");
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create client.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Clients</h1>
          <p className="text-sm text-muted">
            Manage client organizations, contacts, projects, and portal access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className={`inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-auto ${
            showForm
              ? "border border-subtle bg-surface text-ink hover:bg-subtle"
              : "bg-brand-primary text-on-brand hover:bg-brand-hover"
          }`}
        >
          <Plus className={`h-4 w-4 transition-transform ${showForm ? "rotate-45" : ""}`} aria-hidden={true} />
          <span>{showForm ? "Cancel" : "Add Client"}</span>
        </button>
      </header>

      {showForm ? (
        <section
          aria-labelledby="new-client-heading"
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
        >
          <h2 id="new-client-heading" className="text-base font-semibold text-ink">
            Create Client Workspace
          </h2>
          <form onSubmit={handleCreateClient} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="client-contact-name" className="block text-xs font-medium text-muted mb-1">
                Primary Contact Name <span className="text-rose-text">*</span>
              </label>
              <input
                id="client-contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="client-company" className="block text-xs font-medium text-muted mb-1">
                Company Name <span className="text-rose-text">*</span>
              </label>
              <input
                id="client-company"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Kinetix Retail Pvt Ltd"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="client-email" className="block text-xs font-medium text-muted mb-1">
                Email <span className="text-rose-text">*</span>
              </label>
              <input
                id="client-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@kinetix.in"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="client-phone" className="block text-xs font-medium text-muted mb-1">
                WhatsApp / Phone
              </label>
              <input
                id="client-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            {formError ? (
              <p
                role="alert"
                className="sm:col-span-2 rounded-lg border border-rose-border bg-rose-bg px-3 py-2 text-xs font-medium text-rose-text"
              >
                {formError}
              </p>
            ) : null}

            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} /> : null}
                <span>{isSubmitting ? "Creating..." : "Create Client"}</span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden={true}
        />
        <input
          type="search"
          aria-label="Search clients"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clients by name, company, or email..."
          className="w-full min-h-[44px] rounded-xl border border-subtle bg-surface pl-10 pr-4 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        />
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-xl border border-subtle bg-surface" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface p-8 text-center">
          <Building2 className="mx-auto h-8 w-8 text-ink-subtle" aria-hidden={true} />
          <p className="mt-2 text-sm font-medium text-ink">No clients found</p>
          <p className="mt-1 text-xs text-muted">
            {search ? "Try adjusting your search query." : "Add your first client to get started."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((client) => (
              <Link
                key={client.id}
                href={`/app/clients/${client.id}`}
                className="group flex flex-col justify-between rounded-xl border border-subtle bg-surface p-5 shadow-xs transition-colors hover:border-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-ink group-hover:text-brand-primary">
                        {client.companyName}
                      </h2>
                      <p className="truncate text-xs text-muted">{client.name}</p>
                    </div>
                    <StatusBadge status={client.status} />
                  </div>

                  <div className="space-y-1 text-xs text-muted">
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                      <span className="truncate">{client.email}</span>
                    </p>
                    {client.phone ? (
                      <p className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                        <span className="truncate">{client.phone}</span>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-subtle pt-3 text-xs font-medium text-muted">
                  <span>{client._count?.projects ?? 0} projects</span>
                  <span className="inline-flex items-center gap-1 text-brand-primary">
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                  </span>
                </div>
              </Link>
          ))}
        </div>
      )}
    </div>
  );
}
