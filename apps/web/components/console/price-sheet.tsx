"use client";

import { useRef, useState } from "react";
import type { AdminDeliveryRegion, DeliveryPrices } from "@fonex/shared";
import { Icon } from "@/components/fx/icon";
import { Overlay } from "@/components/fx/overlay";
import { cleanPrice, feeText, toDollars, toFee } from "@/lib/catalogue";
import { downloadCsv } from "@/lib/download-csv";
import { priceRows, readPastedPrices, readPriceFile, type PriceFile } from "@/lib/price-file";
import { LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";

type District = AdminDeliveryRegion["districts"][number];
type Filled = PriceFile & { name?: string };

const priceCount = (n: number) => `${n} ${n === 1 ? "price" : "prices"}`;

/** Every district of one or more regions in one list, saved together. Typed in, or filled in from a file. */
export function PriceSheet({
  title,
  regions,
  all,
  onSave,
  onClose,
}: {
  title: string;
  regions: AdminDeliveryRegion[];
  /** To recognise the regions in a file that aren't open here. */
  all: AdminDeliveryRegion[];
  onSave: (prices: DeliveryPrices["prices"]) => Promise<void>;
  onClose: () => void;
}) {
  const districts = regions.flatMap((r) => r.districts);
  // Only what was typed. An empty price keeps the saved one.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [groupPrice, setGroupPrice] = useState("");
  const [groupProblem, setGroupProblem] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** What a file or a paste filled in. A paste has no name. */
  const [file, setFile] = useState<Filled | null>(null);
  const [fileProblem, setFileProblem] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const save = useRef<HTMLButtonElement>(null);
  // Stops a second press before the button shows “Saving…”.
  const sending = useRef(false);

  const shown = (d: District) => typed[d.id] ?? toDollars(d.feeCents);
  const newFee = (d: District) => {
    const fee = toFee(typed[d.id] ?? "");
    return fee !== null && (fee !== d.feeCents || !d.active) ? fee : null;
  };
  const prices = districts.flatMap((d) => {
    const feeCents = newFee(d);
    return feeCents === null ? [] : [{ id: d.id, feeCents }];
  });
  const on = districts.filter((d) => d.active).length;
  const allSelected = selected.length === districts.length;

  function type(changes: Record<string, string>) {
    setTyped((before) => ({ ...before, ...changes }));
    setProblem("");
    setLeaving(false);
  }

  function close() {
    if (busy) return;
    if (prices.length) setLeaving(true);
    else onClose();
  }

  function priceSelected() {
    if (!selected.length) return setGroupProblem("Select at least one district first.");
    if (toFee(groupPrice) === null) return setGroupProblem("Type the price first.");
    type(Object.fromEntries(selected.map((id) => [id, groupPrice])));
    setSelected([]);
    setGroupPrice("");
  }

  /** Prices that are already saved go back to unchanged. */
  function fillIn(read: PriceFile, replaced: string[]) {
    const gone = new Set([...replaced, ...read.same]);
    setTyped((before) => ({
      ...Object.fromEntries(Object.entries(before).filter(([id]) => !gone.has(id))),
      ...read.prices,
    }));
    setProblem("");
    setLeaving(false);
  }

  async function upload(chosen: File | undefined) {
    if (!chosen) return;
    setFile(null);
    setFileProblem("");
    try {
      const read = await readPriceFile(chosen, regions, all);
      // A corrected file replaces what the last one filled in.
      fillIn(read, file?.name ? Object.keys(file.prices) : []);
      setFile({ ...read, name: chosen.name });
    } catch (err) {
      setFileProblem(err instanceof Error ? err.message : "This file couldn’t be opened.");
    }
    list.current?.scrollTo({ top: 0 });
  }

  function paste(event: React.ClipboardEvent, from: District) {
    const text = event.clipboardData.getData("text/plain");
    if (!text.trim()) return;
    event.preventDefault();
    const read = readPastedPrices(text, from, regions, all);
    fillIn(read, []);
    setFile(read);
    setFileProblem("");
    if (read.problems.length || read.elsewhere) list.current?.scrollTo({ top: 0 });
  }

  function undo() {
    setTyped({});
    setFile(null);
    setFileProblem("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    if (!prices.length) return setProblem("Change a price first.");
    sending.current = true;
    setBusy(true);
    setProblem("");
    try {
      await onSave(prices);
    } catch (err) {
      setProblem(messageOf(err, "The prices weren’t saved. Check your connection and try again."));
      sending.current = false;
      setBusy(false);
    }
  }

  function status(d: District, region: AdminDeliveryRegion) {
    if (newFee(d) !== null) {
      if (!d.active) return "Turns on";
      const before = d.feeCents ?? region.feeCents;
      return before === null ? "New" : `Was ${feeText(before)}`;
    }
    if (!d.active) return "Not delivering";
    return d.feeCents === null ? "Uses the region’s fee" : "Delivering";
  }

  return (
    <>
      <Overlay label={`Prices for ${title}`} className="price-sheet" onClose={close}>
        <form onSubmit={(e) => void submit(e)}>
          <header>
            <div>
              <h2 className="h2">{title}</h2>
              <p className="sm mut">
                Delivering to {on} of {districts.length} districts. A new price turns a district on.
                <span className="no-m"> You can paste prices from Numbers or Excel.</span>
              </p>
            </div>
            <div className="files">
              <button
                type="button"
                className="btn sec2 s"
                onClick={() =>
                  downloadCsv(
                    `delivery-prices-${title
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, " ")
                      .trim()
                      .replaceAll(" ", "-")}`,
                    priceRows(regions, shown),
                  )
                }
              >
                <Icon name="download" size={17} />
                Download
              </button>
              <button type="button" className="btn sec2 s" onClick={() => picker.current?.click()}>
                <Icon name="upload" size={17} />
                Upload
              </button>
              <input
                ref={picker}
                type="file"
                accept=".csv,text/csv,.numbers,.xlsx"
                hidden
                aria-label="Price file"
                onChange={(e) => {
                  void upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            <button type="button" className="ib" aria-label="Close" onClick={close}>
              <Icon name="x" size={20} />
            </button>
          </header>

          <div className="group">
            <label>
              <input
                type="checkbox"
                checked={allSelected}
                ref={(box) => {
                  if (box) box.indeterminate = selected.length > 0 && !allSelected;
                }}
                onChange={() => setSelected(allSelected ? [] : districts.map((d) => d.id))}
              />
              {selected.length
                ? `${selected.length} selected`
                : "Select districts to give them the same price"}
            </label>
            <span className={groupPrice ? "money" : undefined}>
              <input
                className="in pin"
                value={groupPrice}
                inputMode="decimal"
                maxLength={7}
                placeholder="Price"
                aria-label="Price for the selected districts in dollars"
                aria-describedby={groupProblem ? "group-problem" : undefined}
                onChange={(e) => {
                  setGroupPrice(cleanPrice(e.target.value));
                  setGroupProblem("");
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  priceSelected();
                }}
              />
            </span>
            <button type="button" className="btn sec2 s" onClick={priceSelected}>
              Apply to selected
            </button>
            {groupProblem && (
              <p id="group-problem" className="hint e" role="alert">
                {groupProblem}
              </p>
            )}
          </div>

          <div className="rows" ref={list}>
            {fileProblem && (
              <p className="from-file hint e" role="alert">
                {fileProblem}
              </p>
            )}
            {file && <FromFile file={file} />}
            {regions.map((region) => (
              <section key={region.id} aria-label={region.name}>
                {regions.length > 1 && <h3 className="h4">{region.name}</h3>}
                <div>
                  {region.districts.map((d) => {
                    const value = shown(d);
                    return (
                      <div className={newFee(d) === null ? "price" : "price new"} key={d.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={selected.includes(d.id)}
                            onChange={() => {
                              setGroupProblem("");
                              setSelected((ids) =>
                                ids.includes(d.id)
                                  ? ids.filter((id) => id !== d.id)
                                  : [...ids, d.id],
                              );
                            }}
                          />
                          <span>
                            <b className="nm">{d.name}</b>
                            <span className="sm mut" id={`price-${d.id}`}>
                              {status(d, region)}
                            </span>
                          </span>
                        </label>
                        <span className={value ? "money" : undefined}>
                          <input
                            className="in pin"
                            value={value}
                            inputMode="decimal"
                            maxLength={7}
                            placeholder={d.active ? toDollars(region.feeCents) : "Price"}
                            aria-label={`Price for ${d.name} in dollars`}
                            aria-describedby={`price-${d.id}`}
                            onFocus={(e) => e.target.select()}
                            onPaste={(e) => paste(e, d)}
                            onChange={(e) => type({ [d.id]: cleanPrice(e.target.value) })}
                            onBlur={() => {
                              if (d.id in typed && toFee(typed[d.id]) === null)
                                type({ [d.id]: toDollars(d.feeCents) });
                            }}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter") return;
                              e.preventDefault();
                              const fields = [
                                ...(list.current?.querySelectorAll<HTMLElement>(".pin") ?? []),
                              ];
                              const next = fields[fields.indexOf(e.currentTarget) + 1];
                              (next ?? save.current)?.focus();
                            }}
                          />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <footer>
            {leaving ? (
              <>
                <p role="alert">Close without saving {priceCount(prices.length)}?</p>
                <button type="button" className="btn" onClick={onClose}>
                  Close
                </button>
                <button
                  key="keep"
                  type="button"
                  className="btn amb"
                  autoFocus
                  onClick={() => setLeaving(false)}
                >
                  Keep editing
                </button>
              </>
            ) : (
              <>
                <p role={problem ? "alert" : "status"}>
                  {problem ||
                    (prices.length ? `${priceCount(prices.length)} to save` : "No changes yet")}
                </p>
                {prices.length > 0 && !busy && (
                  <button type="button" className="btn" onClick={undo}>
                    Undo
                  </button>
                )}
                <button type="submit" className="btn amb" ref={save} aria-disabled={busy}>
                  {busy ? "Saving…" : "Save prices"}
                </button>
              </>
            )}
          </footer>
        </form>
      </Overlay>
      <LeaveGuard active={prices.length > 0} />
    </>
  );
}

/** What the file or paste changed and what needs fixing. */
function FromFile({ file }: { file: Filled }) {
  const [every, setEvery] = useState(false);
  const count = Object.keys(file.prices).length;
  const problems = every ? file.problems : file.problems.slice(0, 4);
  return (
    <div className="from-file" role="status">
      <p>
        <b>
          {count
            ? `${priceCount(count)} ${file.name ? `filled in from ${file.name}` : "pasted"}. Check them, then save.`
            : `${file.name ?? "What you pasted"} has no new prices.`}
        </b>
      </p>
      {file.elsewhere > 0 && (
        <p className="sm mut">
          {priceCount(file.elsewhere)} for other regions left out. Use “Set all prices” for those.
        </p>
      )}
      {problems.length > 0 && (
        <ul className="sm">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {problems.length < file.problems.length && (
        <button type="button" className="btn s" onClick={() => setEvery(true)}>
          Show {file.problems.length - problems.length} more
        </button>
      )}
    </div>
  );
}
