"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { branchNeeds, branchSchema, type AdminBranch } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { apiClient, ApiError } from "@/lib/api-client";
import { hoursText, mapLink, readPosition, week } from "@/lib/branches";
import { uploadPhoto } from "@/lib/upload-photo";
import { MoreNav } from "./console-nav";
import { FileButton } from "./file-button";
import { LeaveGuard } from "./leave-guard";
import { messageOf } from "./message-of";
import { PhotoStudio } from "./photo-studio";

const PATH = "/api/admin/branches";

/** The map tool only works in a browser, and only this page needs it. */
const PinMap = dynamic(() => import("./pin-map").then((m) => m.PinMap), {
  ssr: false,
  loading: () => (
    <div className="pin-map">
      <p className="note" role="status">
        Loading the map…
      </p>
    </div>
  ),
});

type Draft = {
  name: string;
  city: string;
  address: string;
  phone: string;
  whatsapp: string;
  openDays: number[];
  opensAt: string;
  closesAt: string;
  /** The two map numbers, as typed or pasted. */
  position: string;
  imageUrl: string | null;
  active: boolean;
};

const toDraft = (branch: AdminBranch | null): Draft => ({
  name: branch?.name ?? "",
  city: branch?.city ?? "",
  address: branch?.address ?? "",
  phone: branch?.phone ?? "",
  whatsapp: branch?.whatsapp ?? "",
  openDays: branch?.openDays ?? [],
  opensAt: branch?.opensAt ?? "",
  closesAt: branch?.closesAt ?? "",
  position:
    branch && branch.latitude !== null && branch.longitude !== null
      ? `${branch.latitude}, ${branch.longitude}`
      : "",
  imageUrl: branch?.imageUrl ?? null,
  active: branch?.active ?? false,
});

function toInput({ position, opensAt, closesAt, ...rest }: Draft) {
  const at = readPosition(position);
  return {
    ...rest,
    opensAt: opensAt || null,
    closesAt: closesAt || null,
    latitude: at?.latitude ?? null,
    longitude: at?.longitude ?? null,
  };
}

/** The field on the page that shows a problem the rules found. */
const fieldOf: Record<string, string> = {
  latitude: "position",
  longitude: "position",
  opensAt: "closesAt",
};

export function BranchEditor({ id }: { id: string }) {
  const isNew = id === "new";
  const [branch, setBranch] = useState<AdminBranch | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">(isNew ? "ready" : "loading");
  const [failed, setFailed] = useState("");

  const load = useCallback(async () => {
    if (isNew) return;
    try {
      setBranch(await apiClient.get<AdminBranch>(`${PATH}/${id}`));
      setState("ready");
      setFailed("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return setState("missing");
      setFailed(messageOf(err, "The branch didn’t load. Check your connection and try again."));
    }
  }, [id, isNew]);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (state === "missing")
    return (
      <div className="empty">
        <h1 className="h2">We can’t find that branch</h1>
        <Link href="/admin/branches" className="btn pri">
          All branches
        </Link>
      </div>
    );
  if (failed)
    return (
      <div className="empty" role="alert">
        <p className="hint e">{failed}</p>
        <button type="button" className="btn sec2" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  if (state === "loading")
    return (
      <p className="mut" role="status">
        Loading the branch…
      </p>
    );
  return <Editor branch={branch} />;
}

function Editor({ branch }: { branch: AdminBranch | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(branch);
  const [draft, setDraft] = useState(() => toDraft(branch));
  const [status, setStatus] = useState<"" | "edited" | "saving" | "saved">("");
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [preparing, setPreparing] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const page = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (Object.keys(problems).length)
      page.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [problems]);

  function edit(change: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...change }));
    setStatus("edited");
    setProblems({});
  }

  async function changePhoto(photo: Blob) {
    setUploading(true);
    try {
      edit({ imageUrl: await uploadPhoto(photo, "branches") });
    } catch (err) {
      toast.error(messageOf(err, "The photo didn’t upload. Choose it again."));
    } finally {
      setUploading(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (status === "saving") return;
    if (uploading) return void toast.error("The photo is still uploading. Save when it’s done.");
    if (draft.position.trim() && !readPosition(draft.position))
      return setProblems({ position: "Paste the two numbers, like 2.0347, 45.3029" });

    const result = branchSchema.safeParse(toInput(draft));
    if (!result.success) {
      const found: Record<string, string> = {};
      for (const { path, message } of result.error.issues)
        found[fieldOf[String(path[0])] ?? String(path[0])] ??= message;
      return setProblems(found);
    }
    setStatus("saving");
    try {
      const next = saved
        ? await apiClient.put<AdminBranch>(`${PATH}/${saved.id}`, result.data)
        : await apiClient.post<AdminBranch>(PATH, result.data);
      setSaved(next);
      setDraft(toDraft(next));
      setStatus("saved");
      toast.success(`${next.name} saved`);
      if (!saved) router.replace(`/admin/branches/${next.id}`);
    } catch (err) {
      setStatus("edited");
      toast.error(messageOf(err, "The branch wasn’t saved. Try again."));
    }
  }

  const problem = (key: string) =>
    problems[key] && (
      <span className="hint e" id={`problem-${key}`}>
        {problems[key]}
      </span>
    );
  /** Marks a field that has a problem, and links it to the message. */
  const field = (key: string) => ({
    id: `branch-${key}`,
    className: problems[key] ? "in err" : "in",
    "aria-invalid": Boolean(problems[key]),
    "aria-describedby": problems[key] ? `problem-${key}` : undefined,
  });
  const text = (
    key: "name" | "city" | "address" | "phone" | "whatsapp",
    label: string,
    max: number,
    more: React.ComponentProps<"input"> & { hint?: string } = {},
  ) => {
    const { hint, ...input } = more;
    return (
      <div className="fld">
        <label htmlFor={`branch-${key}`}>{label}</label>
        <input
          {...field(key)}
          {...input}
          maxLength={max}
          value={draft[key]}
          onChange={(e) => edit({ [key]: e.target.value })}
        />
        {problem(key) || (hint && <span className="hint">{hint}</span>)}
      </div>
    );
  };

  const input = toInput(draft);
  const needs = branchNeeds({
    ...input,
    address: draft.address.trim() || null,
    phone: draft.phone.trim() || null,
    whatsapp: draft.whatsapp.trim() || null,
  }).map((need) => need.field);
  const checklist = [
    { label: "Address", done: !needs.includes("address") },
    { label: "Phone or WhatsApp", done: !needs.includes("phone") },
    { label: "Opening hours", done: !needs.includes("openDays") },
    { label: "Map position", done: !needs.includes("latitude") },
  ];

  return (
    <>
      <MoreNav />
      <form ref={page} noValidate inert={status === "saving"} onSubmit={(e) => void save(e)}>
        <LeaveGuard active={status === "edited" || uploading} />
        <div className="savebar">
          <div className="row" style={{ gap: 10, minWidth: 0 }}>
            <Link
              href="/admin/branches"
              className="ib"
              aria-label="Back to branches"
              style={{ marginLeft: -10 }}
            >
              <Icon name="back" />
            </Link>
            <h1 className="h2">{draft.name || "New branch"}</h1>
          </div>
          <div className="row">
            <span className="sm mut no-m" role="status">
              {status === "edited" ? "Not saved yet" : status === "saved" ? "Saved" : ""}
            </span>
            <button type="submit" className="btn pri">
              {status === "saving" ? "Saving…" : "Save branch"}
            </button>
          </div>
        </div>

        {Object.keys(problems).length > 0 && (
          <p className="hint e" role="alert" style={{ marginBottom: 20 }}>
            Not saved yet. {[...new Set(Object.values(problems))].join(". ")}.
          </p>
        )}

        <div className="editor">
          <div>
            <section className="sec-a">
              <h2 className="h3">Where it is</h2>
              <div className="stack" style={{ gap: 18 }}>
                <div className="g2">
                  {text("name", "Branch name", 60, { placeholder: "Main branch" })}
                  {text("city", "City", 60, { placeholder: "Mogadishu" })}
                </div>
                {text("address", "Address or landmark", 200, {
                  hint: "Write it the way you’d tell a taxi driver.",
                })}
              </div>
            </section>

            <section className="sec-a">
              <div>
                <h2 className="h3">On the map</h2>
                <p className="mut" style={{ marginTop: 4 }}>
                  Put the pin on the shop, or enter its exact numbers below.
                </p>
              </div>
              <div className="stack" style={{ gap: 18 }}>
                <PinMap
                  latitude={input.latitude}
                  longitude={input.longitude}
                  city={draft.city}
                  onPin={(latitude, longitude) => edit({ position: `${latitude}, ${longitude}` })}
                />
                <div className="fld">
                  <label htmlFor="branch-position">Map numbers</label>
                  <div className="row wr" style={{ gap: 10 }}>
                    <input
                      {...field("position")}
                      placeholder="2.0347, 45.3029"
                      autoComplete="off"
                      style={{ flex: "1 1 220px", width: "auto" }}
                      value={draft.position}
                      onChange={(e) => {
                        // A pasted link becomes the two numbers, so it's clear what is saved.
                        const text = e.target.value;
                        const at = text.includes("://") ? readPosition(text) : null;
                        edit({ position: at ? `${at.latitude}, ${at.longitude}` : text });
                      }}
                    />
                    {input.latitude !== null && input.longitude !== null && (
                      <a
                        href={mapLink(input.latitude, input.longitude)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn sec2"
                      >
                        <Icon name="ext" size={17} />
                        Check on Google Maps
                      </a>
                    )}
                  </div>
                  {problem("position") || (
                    <span className="hint">
                      The pin fills these in. If you already have them, type or paste them here and
                      the pin moves.
                    </span>
                  )}
                </div>
              </div>
            </section>

            <section className="sec-a">
              <h2 className="h3">How to reach it</h2>
              <div className="g2">
                {text("phone", "Phone", 24, { type: "tel", placeholder: "+252 61 234 5678" })}
                {text("whatsapp", "WhatsApp", 24, { type: "tel", placeholder: "+252 61 234 5678" })}
              </div>
            </section>

            <section className="sec-a">
              <h2 className="h3">Opening hours</h2>
              <div className="stack" style={{ gap: 18 }}>
                <div>
                  <div className="row wr" role="group" aria-label="Open days" style={{ gap: 8 }}>
                    {week.map(({ day, short, name }) => {
                      const on = draft.openDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          className={on ? "chip on" : "chip"}
                          aria-pressed={on}
                          aria-label={name}
                          onClick={() =>
                            edit({
                              openDays: on
                                ? draft.openDays.filter((d) => d !== day)
                                : [...draft.openDays, day],
                            })
                          }
                        >
                          {short}
                        </button>
                      );
                    })}
                  </div>
                  {problem("openDays")}
                </div>
                <div className="g2">
                  <div className="fld">
                    <label htmlFor="branch-opensAt">Opens</label>
                    <input
                      id="branch-opensAt"
                      className="in"
                      type="time"
                      value={draft.opensAt}
                      onChange={(e) => edit({ opensAt: e.target.value })}
                    />
                  </div>
                  <div className="fld">
                    <label htmlFor="branch-closesAt">Closes</label>
                    <input
                      {...field("closesAt")}
                      type="time"
                      value={draft.closesAt}
                      onChange={(e) => edit({ closesAt: e.target.value })}
                    />
                    {problem("closesAt")}
                  </div>
                </div>
                {hoursText(input) && <p className="sm mut">{hoursText(input)}</p>}
              </div>
            </section>
          </div>

          <aside>
            <div className="beside">
              <h2 className="h3">Photo</h2>
              <div>
                <FileButton
                  className="branch-photo"
                  aria-label={draft.imageUrl ? "Change the photo" : "Add a photo"}
                  aria-busy={uploading}
                  disabled={uploading}
                  onFiles={([file]) => setPreparing(file)}
                >
                  {draft.imageUrl && <Pic src={draft.imageUrl} />}
                  {(uploading || !draft.imageUrl) && (
                    <span>
                      <Icon name="image" size={24} />
                      {uploading ? "Uploading…" : "Add a photo of the shopfront"}
                    </span>
                  )}
                </FileButton>
                <p className="hint" style={{ marginTop: 10 }}>
                  {draft.imageUrl
                    ? "Click the photo to change it."
                    : "Optional. It helps people recognise the shop from the street."}
                </p>
              </div>
              <div className="abox">
                <div className="row between" style={{ marginBottom: 8 }}>
                  <h2 className="h3">Show to shoppers</h2>
                  <button
                    type="button"
                    className={draft.active ? "tgl on" : "tgl"}
                    role="switch"
                    aria-checked={draft.active}
                    aria-label="Show to shoppers"
                    onClick={() => edit({ active: !draft.active })}
                  />
                </div>
                <p className="hint">It needs these first:</p>
                <ul>
                  {checklist.map((c) => (
                    <li className="row" style={{ minHeight: 36, gap: 10 }} key={c.label}>
                      <span className={c.done ? "cb on" : "cb"} style={{ borderRadius: "50%" }}>
                        <Icon name="check" size={13} strokeWidth={2.8} />
                      </span>
                      {c.label}
                      <span className="sr">{c.done ? "done" : "missing"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </form>

      {preparing && (
        <PhotoStudio
          photos={[preparing]}
          tile={null}
          scene
          onUse={(photo) => void changePhoto(photo)}
          onClose={() => setPreparing(null)}
        />
      )}
    </>
  );
}
