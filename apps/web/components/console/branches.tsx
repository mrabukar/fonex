"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { branchNeeds, type AdminBranch } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { apiClient } from "@/lib/api-client";
import { hoursText } from "@/lib/branches";
import { plural } from "@/lib/format";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";

const PATH = "/api/admin/branches";

export function Branches() {
  const [branches, setBranches] = useState<AdminBranch[] | null>(null);
  const [failed, setFailed] = useState("");
  const saving = useRef(new Set<string>());

  const load = useCallback(async () => {
    try {
      setBranches(await apiClient.get<AdminBranch[]>(PATH));
      setFailed("");
    } catch (err) {
      setFailed(messageOf(err, "The branches didn’t load. Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const put = (branch: AdminBranch) =>
    setBranches((all) => all && all.map((b) => (b.id === branch.id ? branch : b)));

  async function toggle(branch: AdminBranch) {
    if (saving.current.has(branch.id)) return;
    saving.current.add(branch.id);
    const active = !branch.active;
    put({ ...branch, active });
    try {
      put(await apiClient.patch<AdminBranch>(`${PATH}/${branch.id}/active`, { active }));
    } catch (err) {
      put(branch);
      toast.error(messageOf(err, `${branch.name} wasn’t changed. Try again.`));
    } finally {
      saving.current.delete(branch.id);
    }
  }

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Branches</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            Shoppers will only see branches that are on.
          </p>
        </div>
        <Link href="/admin/branches/new" className="btn pri">
          <Icon name="plus" size={18} />
          Add branch
        </Link>
      </div>

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!branches && !failed && (
        <p className="mut" role="status">
          Loading branches…
        </p>
      )}

      {branches && (
        <div style={{ maxWidth: 920 }}>
          {!branches.length && (
            <p className="mut">No branches yet. Start with your main shop in Mogadishu.</p>
          )}
          {branches.map((b) => (
            <Row key={b.id} branch={b} onToggle={() => void toggle(b)} />
          ))}
        </div>
      )}
    </>
  );
}

function Row({ branch: b, onToggle }: { branch: AdminBranch; onToggle: () => void }) {
  const page = `/admin/branches/${b.id}`;
  const needs = branchNeeds(b).map((need) => need.label);
  return (
    <div className="ar branch-row">
      <span className="t shopfront">
        {b.imageUrl ? <Pic src={b.imageUrl} /> : <Icon name="store" size={22} />}
      </span>
      <div style={{ minWidth: 0 }}>
        <Link href={page} className="nm">
          {b.name}
        </Link>
        <p className="sm mut">{b.address ? `${b.address}, ${b.city}` : b.city}</p>
        {needs.length > 0 ? (
          <p className="sm needs">Needs {new Intl.ListFormat("en").format(needs)}</p>
        ) : (
          <p className="sm mut">{hoursText(b)}</p>
        )}
        <Link href={`${page}/products`} className="products-link">
          {b.productCount ? `${plural(b.productCount, "product")} on the shelf` : "Fill its shelf"}
          <span className="sr">, {b.name}</span>
          <Icon name="right" size={16} />
        </Link>
      </div>
      <Link href={page} className="btn sec2 s">
        Edit<span className="sr"> {b.name}</span>
      </Link>
      <button
        type="button"
        className={b.active ? "tgl on" : "tgl"}
        role="switch"
        aria-checked={b.active}
        aria-label={`Show ${b.name} to shoppers`}
        onClick={onToggle}
      />
    </div>
  );
}
