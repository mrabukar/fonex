"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PartnerFormDialog } from "@/app/admin/(app)/partners/components/partner-form-dialog";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { Pic } from "@/components/fx/pic";
import { apiClient, ApiError, fetchAllPages } from "@/lib/api-client";
import { downloadCsv } from "@/lib/download-csv";
import { externalUrl } from "@/lib/format";
import type { Partner } from "@/lib/types";
import { MoreNav } from "./console-nav";
import { SearchBox } from "./search-box";

const typeLabels: Record<Partner["type"], string> = {
  manufacturer: "Manufacturer",
  retailer: "Retailer",
  tech_provider: "Technology provider",
  community: "Community organization",
};

const columns = "52px minmax(0,1fr) auto auto";

/** Unlike the rest of the new admin, this page already reads and writes the real API. */
export function Partners() {
  const [partners, setPartners] = useState<Partner[] | null>(null);
  const [failed, setFailed] = useState("");
  const [q, setQ] = useState("");
  // The key gives every opening of the form a fresh start.
  const [form, setForm] = useState<{ key: number; open: boolean; partner: Partner | null }>({
    key: 0,
    open: false,
    partner: null,
  });
  const [deleting, setDeleting] = useState<Partner | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const all = await fetchAllPages<Partner>("/api/partners", {});
      setPartners(all);
      setFailed("");
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "The partners didn’t load.");
    }
  }, []);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const openForm = (partner: Partner | null) =>
    setForm((f) => ({ key: f.key + 1, open: true, partner }));

  const text = q.trim().toLowerCase();
  const shown = (partners ?? []).filter((p) =>
    `${p.name} ${typeLabels[p.type]}`.toLowerCase().includes(text),
  );

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await apiClient.delete(`/api/partners/${deleting.id}`);
      toast.success(`${deleting.name} deleted`);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "The partner wasn’t deleted. Try again.");
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Partners</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            The organizations shown on the Partnerships page.
          </p>
        </div>
        <div className="row wr">
          <SearchBox label="Search partners" value={q} onChange={setQ} />
          <button
            type="button"
            className="btn sec2 s"
            disabled={!shown.length}
            onClick={() =>
              downloadCsv("partners", [
                ["Name", "Type", "Website", "Order"],
                ...shown.map((p) => [p.name, typeLabels[p.type], p.websiteUrl ?? "", p.order]),
              ])
            }
          >
            Export
          </button>
          <button type="button" className="btn pri s" onClick={() => openForm(null)}>
            <Icon name="plus" size={18} />
            Add partner
          </button>
        </div>
      </div>

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!partners && !failed && (
        <p className="mut" role="status">
          Loading partners…
        </p>
      )}
      {partners && !shown.length && (
        <p className="mut" style={{ padding: "24px 0" }}>
          {text ? "No partner matches that search." : "No partners yet. Add the first one."}
        </p>
      )}

      <div style={{ maxWidth: 980 }}>
        {shown.map((p) => (
          <div className="ar" key={p.id} style={{ gridTemplateColumns: columns, gap: 14 }}>
            <span className="t" style={{ background: "#F4F6FB" }}>
              {p.logoUrl ? <Pic src={p.logoUrl} /> : <Icon name="store" size={22} />}
            </span>
            <div style={{ minWidth: 0 }}>
              <b className="nm">{p.name}</b>
              <p className="sm mut">{typeLabels[p.type]}</p>
              {p.websiteUrl && (
                <a
                  href={externalUrl(p.websiteUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link sm no-m"
                >
                  {p.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                </a>
              )}
            </div>
            <button
              type="button"
              className="ib"
              aria-label={`Delete ${p.name}`}
              onClick={() => setDeleting(p)}
            >
              <Icon name="trash" size={19} />
            </button>
            <button type="button" className="btn sec2 s" onClick={() => openForm(p)}>
              Edit<span className="sr"> {p.name}</span>
            </button>
          </div>
        ))}
      </div>

      <PartnerFormDialog
        key={form.key}
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        initial={form.partner}
        onSaved={load}
      />

      {deleting && (
        <Overlay label="Delete partner" className="dlg" onClose={() => setDeleting(null)}>
          <h2 className="h2">Delete {deleting.name}?</h2>
          <p className="mut" style={{ margin: "12px 0 22px" }}>
            It will disappear from the Partnerships page. This can’t be undone.
          </p>
          <div className="row wr">
            <button
              type="button"
              className="btn sec2"
              style={{ color: "#B3261E" }}
              disabled={busy}
              onClick={remove}
            >
              {busy ? "Deleting…" : "Delete partner"}
            </button>
            <button type="button" className="btn" onClick={() => setDeleting(null)}>
              Keep it
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}
