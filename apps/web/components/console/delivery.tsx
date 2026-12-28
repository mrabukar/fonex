"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { AdminDeliveryRegion, DeliveryChange, DeliveryPrices } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { apiClient } from "@/lib/api-client";
import { cleanPrice, toDollars, toFee } from "@/lib/catalogue";
import { feesOn, priceRange } from "@/lib/delivery-prices";
import { pointOf } from "@/lib/places";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";
import { PriceSheet } from "./price-sheet";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const PATH = "/api/admin/delivery";

/** The map tool only works in a browser. */
const PriceMap = dynamic(() => import("./price-map").then((m) => m.PriceMap), {
  ssr: false,
  loading: () => (
    <div className="pin-map price-map">
      <p className="note" role="status">
        Loading the map…
      </p>
    </div>
  ),
});

type Region = AdminDeliveryRegion;
type District = Region["districts"][number];
/** The name being typed: for a new place, or a new name for one. */
type Naming = { title: string; name: string; path: string; isNew: boolean };

const isOn = (d: District) => d.active;
const delivers = (r: Region) => r.districts.some(isOn);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const rowId = (id: string) => `region-${id}`;
const priceId = (id: string) => `price-${id}`;

/** The list with this region added or replaced. */
const withRegion = (all: Region[], region: Region) =>
  [...all.filter((r) => r.id !== region.id), region].sort((a, b) => a.name.localeCompare(b.name));

export function Delivery() {
  const [regions, setRegions] = useState<Region[] | null>(null);
  const [failed, setFailed] = useState("");
  const [tab, setTab] = useState<"all" | "on" | "off">("all");
  const [q, setQ] = useState("");
  /** The open region’s ID, or nothing for the whole list. */
  const [open, setOpen] = useState("");
  /** The district to go to when its region opens. */
  const [target, setTarget] = useState("");
  const [pointed, setPointed] = useState("");
  const returnTo = useRef("");
  const [naming, setNaming] = useState<Naming | null>(null);
  /** What the price sheet shows: a region’s ID, "all", or nothing. */
  const [pricing, setPricing] = useState("");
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

  const show = useCallback((region: string, district = "") => {
    setOpen(region);
    setTarget(district);
    setPointed("");
    setQ("");
  }, []);
  const showAll = useCallback(() => show(""), [show]);
  const goToPrice = useCallback((id: string) => document.getElementById(priceId(id))?.focus(), []);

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

  async function savePrices(prices: DeliveryPrices["prices"]) {
    await queue.current;
    const saved = await apiClient.patch<Region[]>(`${PATH}/prices`, { prices });
    lastSaved.current = saved;
    setRegions(saved);
    setPricing("");
    toast.success(prices.length === 1 ? "1 price saved" : `${prices.length} prices saved`);
  }

  async function saveName({ path, isNew }: Naming, name: string) {
    const region = isNew
      ? await apiClient.post<Region>(`${PATH}/${path}`, { name })
      : await apiClient.patch<Region>(`${PATH}/${path}`, { name });
    lastSaved.current = withRegion(lastSaved.current, region);
    put(region);
    setNaming(null);
    if (isNew) {
      show(region.id);
      toast.success(`${name} added`);
    }
  }

  useEffect(() => {
    if (open || !returnTo.current) return;
    document.getElementById(rowId(returnTo.current))?.focus();
    returnTo.current = "";
  }, [open]);

  const all = regions ?? [];
  const districts = all.flatMap((r) => r.districts);
  const priced = pricing === "all" ? all : all.filter((r) => r.id === pricing);
  const region = all.find((r) => r.id === open);
  const delivering = all.filter(delivers);
  const waitingFor = all.filter((r) => !delivers(r));
  const listed = { all: [...delivering, ...waitingFor], on: delivering, off: waitingFor }[tab];
  const text = q.trim().toLowerCase();
  const matches = (place: { name: string }) => place.name.toLowerCase().includes(text);
  const foundRegions = all.filter(matches);
  const foundDistricts = all.flatMap((r) =>
    r.districts.filter(matches).map((district) => ({ region: r, district })),
  );
  const onCount = districts.filter(isOn).length;

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Delivery</h1>
          <p className="mut" style={{ marginTop: 6 }}>
            {!regions
              ? "Where you deliver, and for how much."
              : onCount
                ? `You deliver to ${onCount} of ${districts.length} districts, for ${priceRange(all.flatMap(feesOn))}.`
                : "You don’t deliver anywhere yet. Open a region and type a price to start."}
          </p>
        </div>
        <div className="row wr">
          <SearchBox
            label="Search places"
            value={q}
            onChange={(value) => {
              setQ(value);
              setOpen("");
            }}
            minWidth={200}
          />
          <button
            type="button"
            className="btn sec2"
            disabled={!all.length}
            onClick={() => setPricing("all")}
          >
            Set all prices
          </button>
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
        <div className="delivery">
          <div className="list">
            {region ? (
              <RegionView
                key={region.id}
                region={region}
                target={target}
                change={change}
                onBack={() => {
                  returnTo.current = region.id;
                  showAll();
                }}
                onPoint={setPointed}
                onName={setNaming}
                onPrices={() => setPricing(region.id)}
              />
            ) : text ? (
              <>
                {foundRegions.map((r) => (
                  <RegionRow key={r.id} region={r} onOpen={show} onPoint={setPointed} />
                ))}
                {foundDistricts.map(({ region: r, district: d }) => (
                  <button
                    key={d.id}
                    type="button"
                    className="ar region-row"
                    onClick={() => show(r.id, d.id)}
                  >
                    <span>
                      <b className="nm">{d.name}</b>
                      <span className="sm mut">{r.name}</span>
                    </span>
                    <PriceText fees={feesOn({ ...r, districts: [d] })} none="Not delivering" />
                    <Icon name="right" size={18} />
                  </button>
                ))}
                {!foundRegions.length && !foundDistricts.length && (
                  <p className="mut" role="status" style={{ paddingTop: 16 }}>
                    No place matches “{q.trim()}”.
                  </p>
                )}
              </>
            ) : (
              <>
                <Tabs
                  label="Filter regions"
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { value: "all", label: "All regions", count: all.length },
                    { value: "on", label: "Delivering", count: delivering.length },
                    { value: "off", label: "Not yet", count: waitingFor.length },
                  ]}
                />
                {listed.map((r) => (
                  <RegionRow key={r.id} region={r} onOpen={show} onPoint={setPointed} />
                ))}
                {!listed.length && (
                  <p className="mut" style={{ paddingTop: 16 }}>
                    {tab === "off"
                      ? "You deliver in every region."
                      : "You don’t deliver anywhere yet. Open a region under “All regions” and type a price."}
                  </p>
                )}
              </>
            )}
          </div>
          <PriceMap
            regions={regions}
            open={open}
            pointed={pointed}
            onRegion={show}
            onDistrict={goToPrice}
            onAll={showAll}
          />
        </div>
      )}

      {priced.length > 0 && (
        <PriceSheet
          title={pricing === "all" ? "All regions" : priced[0].name}
          regions={priced}
          all={all}
          onSave={savePrices}
          onClose={() => setPricing("")}
        />
      )}
      {naming && <NameDialog naming={naming} onSave={saveName} onClose={() => setNaming(null)} />}
    </>
  );
}

function PriceText({ fees, none }: { fees: number[]; none: string }) {
  if (!fees.length) return <span className="mut">{none}</span>;
  return <b>{capital(priceRange(fees))}</b>;
}

/** One dot for each district, filled when it’s on. */
function RegionRow({
  region,
  onOpen,
  onPoint,
}: {
  region: Region;
  onOpen: (id: string) => void;
  onPoint: (id: string) => void;
}) {
  const { id, name, districts } = region;
  return (
    <button
      type="button"
      id={rowId(id)}
      className="ar region-row"
      onClick={() => onOpen(id)}
      onMouseEnter={() => onPoint(id)}
      onMouseLeave={() => onPoint("")}
      onFocus={() => onPoint(id)}
      onBlur={() => onPoint("")}
    >
      <span>
        <b className="nm">{name}</b>
        <span className="dots" aria-hidden="true">
          {districts.map((d) => (
            <i key={d.id} className={d.active ? "on" : undefined} />
          ))}
        </span>
        <span className="sr">
          , {districts.filter(isOn).length} of {districts.length} districts on,{" "}
        </span>
      </span>
      <PriceText fees={feesOn(region)} none="No prices yet" />
      <Icon name="right" size={18} />
    </button>
  );
}

function RegionView({
  region,
  target,
  change,
  onBack,
  onPoint,
  onName,
  onPrices,
}: {
  region: Region;
  target: string;
  change: (shown: Region, path: string, body: DeliveryChange) => Promise<void>;
  onBack: () => void;
  onPoint: (id: string) => void;
  onName: (naming: Naming) => void;
  onPrices: () => void;
}) {
  const { name, districts, feeCents: regionFee } = region;
  const heading = useRef<HTMLHeadingElement>(null);
  /** The district someone tried to turn on before it had a price. */
  const [missing, setMissing] = useState("");
  const on = districts.filter(isOn).length;
  const allOn = on > 0 && on === districts.length;
  const path = `regions/${region.id}`;
  const unmapped = districts.filter((d) => !pointOf(d.name, name)).map((d) => d.name);

  useEffect(() => {
    (document.getElementById(priceId(target)) ?? heading.current)?.focus();
  }, [target]);

  function changeDistrict(district: District, body: Pick<DeliveryChange, "feeCents" | "active">) {
    setMissing("");
    const next = districts.map((d) => (d === district ? { ...d, ...body } : d));
    void change({ ...region, districts: next }, `districts/${district.id}`, body);
  }

  function askForPrice(district: District) {
    setMissing(district.id);
    document.getElementById(priceId(district.id))?.focus();
  }

  function switchAll() {
    const active = !allOn;
    const first = active && regionFee === null && districts.find((d) => d.feeCents === null);
    if (first) return askForPrice(first);
    const next = districts.map((d) => ({ ...d, active }));
    void change({ ...region, districts: next }, path, { active });
  }

  return (
    <section aria-label={name}>
      <button type="button" className="btn s back" onClick={onBack}>
        <Icon name="back" size={17} />
        All regions
      </button>
      <div className="region-top">
        <div>
          <div className="row" style={{ gap: 2 }}>
            <h2 className="h2" ref={heading} tabIndex={-1}>
              {name}
            </h2>
            <button
              type="button"
              className="ib"
              aria-label={`Rename ${name}`}
              onClick={() => onName({ title: `Rename ${name}`, name, path, isNew: false })}
            >
              <Icon name="edit" size={17} />
            </button>
          </div>
          <p className="sm mut">
            {on} of {districts.length} districts on. Shoppers can only choose those.
          </p>
        </div>
        {districts.length > 0 && (
          <div className="row">
            <button type="button" className="btn sec2 s" onClick={onPrices}>
              Set prices
            </button>
            <button type="button" className="btn sec2 s" onClick={switchAll}>
              {allOn ? "Turn all off" : "Turn all on"}
            </button>
          </div>
        )}
      </div>
      {regionFee !== null && (
        <div className="ar place-row shared">
          <div>
            <b className="nm">Region’s price</b>
            <p className="sm mut">For districts without their own</p>
          </div>
          <FeeInput
            label={`Price for districts in ${name} without their own, in dollars`}
            cents={regionFee}
            placeholder="Price"
            onSave={(feeCents) => void change({ ...region, feeCents }, path, { feeCents })}
          />
        </div>
      )}
      {districts.map((d) => {
        const hasPrice = d.feeCents !== null || regionFee !== null;
        return (
          <div
            className="ar place-row"
            key={d.id}
            onMouseEnter={() => onPoint(d.id)}
            onMouseLeave={() => onPoint("")}
          >
            <div className="row" style={{ gap: 2, minWidth: 0 }}>
              <div style={{ minWidth: 0 }}>
                <b className="nm">{d.name}</b>
                {missing === d.id ? (
                  <p className="hint e" role="alert">
                    Type a price first
                  </p>
                ) : (
                  <p className="sm mut">
                    {!d.active
                      ? "Not delivering"
                      : d.feeCents === null
                        ? "Delivering at the region’s price"
                        : "Delivering"}
                  </p>
                )}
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
              id={priceId(d.id)}
              label={`Price for ${d.name} in dollars`}
              cents={d.feeCents}
              placeholder={regionFee === null ? "Price" : toDollars(regionFee)}
              onSave={(feeCents) =>
                // A new price turns the district on, the same as in the price sheet.
                changeDistrict(d, feeCents === null ? { feeCents } : { feeCents, active: true })
              }
            />
            <button
              type="button"
              className={d.active ? "tgl on on2" : "tgl on2"}
              role="switch"
              aria-checked={d.active}
              aria-label={`Deliver to ${d.name}`}
              onClick={() =>
                d.active || hasPrice ? changeDistrict(d, { active: !d.active }) : askForPrice(d)
              }
            />
          </div>
        );
      })}
      {unmapped.length > 0 && (
        <p className="sm mut" style={{ marginTop: 14 }}>
          Not on the map: {unmapped.join(", ")}.
        </p>
      )}
      <button
        type="button"
        className="btn sec2 s"
        style={{ marginTop: 14 }}
        onClick={() =>
          onName({
            title: `Add a district to ${name}`,
            name: "",
            path: `${path}/districts`,
            isNew: true,
          })
        }
      >
        <Icon name="plus" size={17} />
        Add a district
      </button>
    </section>
  );
}

/** Saves when the typing is done. Escape puts the old fee back. */
function FeeInput({
  id,
  label,
  cents,
  placeholder,
  onSave,
}: {
  id?: string;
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
        id={id}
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
