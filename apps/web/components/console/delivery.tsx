"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminDeliveryRegion, DeliveryChange } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { apiClient } from "@/lib/api-client";
import { centsText, cleanPrice, toDollars } from "@/lib/catalogue";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const PATH = "/api/admin/delivery";

type Region = AdminDeliveryRegion;
type District = Region["districts"][number];
/** The name being typed: for a new place, or a new name for one. */
type Naming = { title: string; name: string; path: string; isNew: boolean };

const feeText = (cents: number) => (cents === 0 ? "free" : centsText(cents));

/** Typed dollars as whole cents. Unlike a price, a fee can be 0. Empty means no fee. */
function toFee(value: string) {
  const dollars = parseFloat(value);
  return Number.isNaN(dollars) ? null : Math.round(dollars * 100);
}

const isOn = (d: District) => d.active;

/** The list with this region added or replaced. */
const withRegion = (all: Region[], region: Region) =>
  [...all.filter((r) => r.id !== region.id), region].sort((a, b) => a.name.localeCompare(b.name));

export function Delivery() {
  const [regions, setRegions] = useState<Region[] | null>(null);
  const [failed, setFailed] = useState("");
  const [tab, setTab] = useState<"all" | "on">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [naming, setNaming] = useState<Naming | null>(null);
  // Changes are sent one after another, so quick clicks save in the right order.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const lastSaved = useRef<Region[]>([]);

  const load = useCallback(async () => {
    try {
      lastSaved.current = await apiClient.get<Region[]>(PATH);
      setRegions(lastSaved.current);
      setFailed("");
    } catch (err) {
      setFailed(
        messageOf(err, "The delivery places didn’t load. Check your connection and try again."),
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const put = (region: Region) => setRegions((all) => withRegion(all ?? [], region));

  /** Shows the change at once. Only the last answer in the queue is shown, or the saved list if one fails. */
  async function change(shown: Region, path: string, body: DeliveryChange) {
    put(shown);
    waiting.current++;
    const turn = queue.current.then(() => apiClient.patch<Region>(`${PATH}/${path}`, body));
    queue.current = turn.catch(() => undefined);
    try {
      const saved = await turn;
      lastSaved.current = withRegion(lastSaved.current, saved);
      if (waiting.current === 1) put(saved);
    } catch (err) {
      toast.error(messageOf(err, `${shown.name} wasn’t changed. Try again.`));
      await queue.current;
      setRegions(lastSaved.current);
      await load();
    } finally {
      waiting.current--;
    }
  }

  async function saveName({ path, isNew }: Naming, name: string) {
    const region = isNew
      ? await apiClient.post<Region>(`${PATH}/${path}`, { name })
      : await apiClient.patch<Region>(`${PATH}/${path}`, { name });
    lastSaved.current = withRegion(lastSaved.current, region);
    put(region);
    setNaming(null);
    if (isNew) {
      setTab("all");
      setQ("");
      setOpen((ids) => [...ids, region.id]);
      toast.success(`${name} added`);
    }
  }

  const all = regions ?? [];
  const districts = all.flatMap((r) => r.districts);
  const text = q.trim().toLowerCase();
  const filtering = tab === "on" || text !== "";
  const shown = all.flatMap((region) => {
    if (!filtering) return [{ region, districts: region.districts }];
    const whole = !text || region.name.toLowerCase().includes(text);
    const matches = region.districts.filter(
      (d) => (tab === "all" || d.active) && (whole || d.name.toLowerCase().includes(text)),
    );
    return matches.length || (whole && tab === "all") ? [{ region, districts: matches }] : [];
  });

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Delivery</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            Shoppers can only choose places that are on.
          </p>
        </div>
        <div className="row">
          <SearchBox label="Search places" value={q} onChange={setQ} minWidth={200} />
          <button
            type="button"
            className="btn sec2"
            onClick={() =>
              setNaming({ title: "Add a region", name: "", path: "regions", isNew: true })
            }
          >
            <Icon name="plus" size={18} />
            <span>
              Add<span className="no-m"> region</span>
            </span>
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
      {!regions && !failed && (
        <p className="mut" role="status">
          Loading delivery places…
        </p>
      )}

      {regions && (
        <div style={{ maxWidth: 920 }}>
          <Tabs
            label="Filter places"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "all", label: "All districts", count: districts.length },
              { value: "on", label: "Delivering to", count: districts.filter(isOn).length },
            ]}
          />
          {shown.map(({ region, districts }) => (
            <RegionRows
              key={region.id}
              region={region}
              districts={districts}
              open={filtering || open.includes(region.id)}
              fixedOpen={filtering}
              onToggle={() =>
                setOpen(
                  open.includes(region.id)
                    ? open.filter((id) => id !== region.id)
                    : [...open, region.id],
                )
              }
              change={change}
              onName={setNaming}
            />
          ))}
          {shown.length === 0 && (
            <p className="mut" style={{ paddingTop: 16 }}>
              {text
                ? "No place matches."
                : "No place is on yet. Open a region under “All districts”, set its fee and turn it on."}
            </p>
          )}
        </div>
      )}

      {naming && <NameDialog naming={naming} onSave={saveName} onClose={() => setNaming(null)} />}
    </>
  );
}

function RegionRows({
  region,
  districts,
  open,
  fixedOpen,
  onToggle,
  change,
  onName,
}: {
  region: Region;
  districts: District[];
  open: boolean;
  /** While searching, every match is open. */
  fixedOpen: boolean;
  onToggle: () => void;
  change: (shown: Region, path: string, body: DeliveryChange) => Promise<void>;
  onName: (naming: Naming) => void;
}) {
  const on = region.districts.filter(isOn).length;
  const allOn = on > 0 && on === region.districts.length;
  const path = `regions/${region.id}`;

  function changeDistrict(district: District, body: Pick<DeliveryChange, "feeCents" | "active">) {
    const districts = region.districts.map((d) => (d === district ? { ...d, ...body } : d));
    void change({ ...region, districts }, `districts/${district.id}`, body);
  }

  return (
    <section aria-label={region.name}>
      <div className="ar place-row">
        <button
          type="button"
          className="region"
          aria-expanded={open}
          disabled={fixedOpen}
          onClick={onToggle}
        >
          <Icon name={open ? "down" : "right"} size={18} />
          <span style={{ minWidth: 0 }}>
            <b className="nm">{region.name}</b>
            <span className="sm mut" style={{ display: "block" }}>
              {on} of {region.districts.length} on
            </span>
          </span>
        </button>
        <FeeInput
          label={`Fee for ${region.name} in dollars`}
          cents={region.feeCents}
          placeholder="Set a fee"
          onSave={(feeCents) => void change({ ...region, feeCents }, path, { feeCents })}
        />
        <button
          type="button"
          className="btn sec2 s"
          disabled={!region.districts.length}
          onClick={() => {
            const active = !allOn;
            void change(
              { ...region, districts: region.districts.map((d) => ({ ...d, active })) },
              path,
              { active },
            );
          }}
        >
          {allOn ? "Turn all off" : "Turn all on"}
          <span className="sr"> in {region.name}</span>
        </button>
      </div>
      {open && (
        <div className="places">
          {districts.map((d) => (
            <div className="ar place-row" key={d.id}>
              <div className="row" style={{ gap: 2, minWidth: 0 }}>
                <div style={{ minWidth: 0 }}>
                  <b className="nm">{d.name}</b>
                  <p className="sm mut">
                    {d.feeCents !== null
                      ? `Its own fee: ${feeText(d.feeCents)}`
                      : region.feeCents !== null
                        ? `Region’s fee: ${feeText(region.feeCents)}`
                        : "No fee yet"}
                  </p>
                </div>
                <button
                  type="button"
                  className="ib"
                  aria-label={`Rename ${d.name}`}
                  onClick={() =>
                    onName({
                      title: `Rename ${d.name}`,
                      name: d.name,
                      path: `districts/${d.id}`,
                      isNew: false,
                    })
                  }
                >
                  <Icon name="edit" size={17} />
                </button>
              </div>
              <FeeInput
                label={`Own fee for ${d.name} in dollars`}
                cents={d.feeCents}
                placeholder="Own fee"
                onSave={(feeCents) => changeDistrict(d, { feeCents })}
              />
              <button
                type="button"
                className={d.active ? "tgl on on2" : "tgl on2"}
                role="switch"
                aria-checked={d.active}
                aria-label={`Deliver to ${d.name}`}
                onClick={() => changeDistrict(d, { active: !d.active })}
              />
            </div>
          ))}
          {!fixedOpen && (
            <div className="row wr" style={{ gap: 10, padding: "14px 0 22px" }}>
              <button
                type="button"
                className="btn sec2 s"
                onClick={() =>
                  onName({
                    title: `Add a district to ${region.name}`,
                    name: "",
                    path: `${path}/districts`,
                    isNew: true,
                  })
                }
              >
                <Icon name="plus" size={17} />
                Add a district
              </button>
              <button
                type="button"
                className="btn s"
                onClick={() =>
                  onName({ title: `Rename ${region.name}`, name: region.name, path, isNew: false })
                }
              >
                Rename region
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Saves when the typing is done. Escape puts the old fee back. */
function FeeInput({
  label,
  cents,
  placeholder,
  onSave,
}: {
  label: string;
  cents: number | null;
  placeholder: string;
  onSave: (cents: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function save() {
    if (draft === null) return;
    setDraft(null);
    const next = toFee(draft);
    if (next !== cents) onSave(next);
  }

  const value = draft ?? toDollars(cents);
  return (
    <span className={value ? "money" : undefined}>
      <input
        className="in pin"
        value={value}
        inputMode="decimal"
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => setDraft(cleanPrice(e.target.value))}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setDraft(null);
        }}
      />
    </span>
  );
}

function NameDialog({
  naming,
  onSave,
  onClose,
}: {
  naming: Naming;
  onSave: (naming: Naming, name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(naming.name);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const text = name.trim();
    if (!text) return setProblem("Add a name first.");
    if (text === naming.name) return onClose();
    setBusy(true);
    try {
      await onSave(naming, text);
    } catch (err) {
      setProblem(messageOf(err, "The name wasn’t saved. Try again."));
      setBusy(false);
    }
  }

  return (
    <Overlay label={naming.title} className="dlg" onClose={onClose}>
      <h2 className="h2">{naming.title}</h2>
      <form className="stack" style={{ gap: 18, marginTop: 18 }} onSubmit={(e) => void submit(e)}>
        <div className="fld">
          <label htmlFor="place-name">Name</label>
          <input
            id="place-name"
            className={problem ? "in err" : "in"}
            value={name}
            maxLength={60}
            autoFocus
            aria-invalid={!!problem}
            aria-describedby={problem ? "place-problem" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setProblem("");
            }}
          />
          {problem && (
            <p id="place-problem" className="hint e" role="alert">
              {problem}
            </p>
          )}
        </div>
        <div className="row wr">
          <button type="submit" className="btn pri" disabled={busy}>
            {busy ? "Saving…" : naming.isNew ? "Add" : "Save"}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Overlay>
  );
}
