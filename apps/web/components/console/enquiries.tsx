"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AdminEnquiry, AdminEnquiryList } from "@fonex/shared";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { Pic } from "@/components/fx/pic";
import { ApiError, apiClient, buildQueryString } from "@/lib/api-client";
import { aboutText, ENQUIRIES, enquiriesChanged, enquiryChat, enquiryPhone } from "@/lib/enquiries";
import { date, dateTime } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { useListView } from "@/lib/use-list-view";
import { usePoll } from "@/lib/use-poll";
import { messageOf } from "./message-of";
import { Pager } from "./pager";
import { SearchBox } from "./search-box";
import { Tabs } from "./tabs";

const shows = ["open", "done", "all"] as const;
type Show = (typeof shows)[number];

const nothing: Record<Show, string> = {
  open: "Everyone has an answer. New messages appear here by themselves.",
  done: "No message has been answered yet.",
  all: "No messages yet. They come from your Contact page.",
};

export function Enquiries() {
  const view = useListView();
  const { page, size } = view;
  const show = shows.find((s) => s === view.params.get("show")) ?? "open";
  // The address follows the typing after a short pause, so each letter isn't a request.
  const q = view.params.get("q") ?? "";
  const open = view.params.get("open") ?? "";

  const asking = buildQueryString({ show, q, page, pageSize: size });
  const [list, setList] = useState<AdminEnquiryList | null>(null);
  const [answered, setAnswered] = useState("");
  const [failed, setFailed] = useState("");
  const latest = useRef(0);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await apiClient.get<AdminEnquiryList>(ENQUIRIES + asking);
      if (turn !== latest.current) return;
      setList(next);
      setAnswered(asking);
      setFailed("");
    } catch (err) {
      if (turn !== latest.current) return;
      setFailed(messageOf(err, "The messages didn’t load. Check your connection and try again."));
    }
  }, [asking]);
  usePoll(load);

  // The last message of the last page may be gone.
  useEffect(() => {
    if (list && page > list.totalPages) view.set({ page: String(list.totalPages), open });
  }, [list, page, view, open]);

  /** Opening and closing a message stays on the same page of the list. */
  const read = (id: string) => view.set({ open: id, page: page > 1 ? String(page) : "" });

  return (
    <>
      <div className="ahd" style={{ marginBottom: 10 }}>
        <h1 className="h1">Enquiries</h1>
        <SearchBox label="Name, phone or words" value={view.q} onChange={view.setQ} />
      </div>
      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!list && !failed && (
        <p className="mut" role="status">
          Loading messages…
        </p>
      )}

      {/* Old messages never stay under a tab or search that didn’t load. */}
      {list && (!failed || answered === asking) && (
        <>
          <Tabs
            label="Filter enquiries"
            value={show}
            onChange={(value) => view.set({ show: value === "open" ? "" : value, open: "" })}
            tabs={[
              { value: "open", label: "To answer", count: list.counts.open },
              { value: "done", label: "Answered", count: list.counts.done },
              { value: "all", label: "All", count: list.counts.open + list.counts.done },
            ]}
          />
          <div
            className={open ? "inbox inbox-scroll op" : "inbox inbox-scroll"}
            style={{ borderTop: 0 }}
          >
            {/* Another page, tab or search starts at the top again. */}
            <div className="li" key={answered}>
              {list.data.length === 0 && (
                <p className="mut" style={{ padding: "24px 18px 24px 0" }}>
                  {q ? "No message matches that search." : nothing[show]}
                </p>
              )}
              {list.data.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={e.id === open ? "on" : undefined}
                  aria-current={e.id === open || undefined}
                  onClick={() => read(e.id)}
                >
                  <span className={e.answeredAt ? "dot" : "dot on"} />
                  <span style={{ minWidth: 0 }}>
                    <b className="nm" style={{ display: "block" }}>
                      {e.name}
                    </b>
                    <span className="sm mut">{aboutText(e)}</span>
                  </span>
                  <span className="sm mut" style={{ alignSelf: "start" }}>
                    {date(String(e.createdAt)).replace(/ \d{4}$/, "")}
                  </span>
                </button>
              ))}
            </div>
            <div className="de">
              {open ? (
                <Message
                  key={open}
                  id={open}
                  listed={list.data.find((e) => e.id === open) ?? null}
                  onBack={() => read("")}
                  onChanged={load}
                />
              ) : (
                list.data.length > 0 && <p className="mut">Choose a message to read it.</p>
              )}
            </div>
          </div>
          <Pager
            label="Pages of enquiries"
            total={list.total}
            page={list.page}
            pages={list.totalPages}
            size={size}
            onPage={(next) => view.set({ page: String(next), open: "" })}
            onSize={(next) => view.set({ size: String(next), open: "" })}
          />
        </>
      )}
    </>
  );
}

/** Stays open after it is answered, even when it leaves the list beside it. */
function Message({
  id,
  listed,
  onBack,
  onChanged,
}: {
  id: string;
  listed: AdminEnquiry | null;
  onBack: () => void;
  onChanged: () => Promise<void>;
}) {
  const [message, setMessage] = useState(listed);
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);
  const latest = useRef(0);
  /** Known at once, so a fast second press does nothing. */
  const sending = useRef(false);

  const load = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const next = await apiClient.get<AdminEnquiry>(`${ENQUIRIES}/${encodeURIComponent(id)}`);
      if (turn !== latest.current) return;
      setMessage(next);
      setFailed("");
    } catch (err) {
      if (turn !== latest.current) return;
      setFailed(
        err instanceof ApiError && err.status === 404
          ? err.message
          : "This message didn’t load. Check your connection.",
      );
    }
  }, [id]);
  usePoll(load);

  async function setAnswered(answered: boolean) {
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    // An older answer that is still on its way is ignored.
    latest.current++;
    try {
      setMessage(await apiClient.patch<AdminEnquiry>(`${ENQUIRIES}/${id}`, { answered }));
      enquiriesChanged();
      await onChanged();
    } catch (err) {
      toast.error(messageOf(err, "That wasn’t saved. Check your connection and try again."));
    }
    sending.current = false;
    setSaving(false);
  }

  const back = (
    <button
      type="button"
      className="row sm b mut only-m"
      style={{ gap: 8, minHeight: 44 }}
      onClick={onBack}
    >
      <Icon name="back" size={18} />
      All enquiries
    </button>
  );

  if (!message)
    return (
      <>
        {back}
        <p className="mut" role={failed ? "alert" : "status"}>
          {failed || "Loading the message…"}
        </p>
      </>
    );

  const { product } = message;
  const phone = enquiryPhone(message);

  return (
    <>
      {back}
      <div className="row between wr" style={{ marginBottom: 20 }}>
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <h2 className="h2">{message.name}</h2>
          <p className="mut" style={{ marginTop: 6 }}>
            {[phone ? phoneText(phone) : message.phone, message.email].filter(Boolean).join(", ")}
          </p>
        </div>
        <span className={message.answeredAt ? "tag g" : "tag w"}>
          {message.answeredAt ? "Answered" : "To answer"}
        </span>
      </div>
      {product && (
        <Link
          href={`/admin/products/${product.id}`}
          className="row"
          style={{ background: "#F4F6FB", borderRadius: 14, padding: 12, marginBottom: 20 }}
        >
          <span
            className="t"
            style={{
              background: product.tile ?? "#EEF1FB",
              width: 64,
              height: 64,
              borderRadius: 10,
              padding: 6,
            }}
          >
            <Pic src={product.imageUrl ?? "/shop/logo.webp"} />
          </span>
          <span>
            <b className="nm">{product.name}</b>
            <br />
            <span className="sm mut">
              {product.priceOnRequest ? "No public price, so shoppers ask" : "See the product"}
            </span>
          </span>
        </Link>
      )}
      <p className="sm b" style={{ marginBottom: 6 }}>
        {message.interest}
        <span className="mut" style={{ fontWeight: 500 }}>
          , {dateTime(String(message.createdAt))}
        </span>
      </p>
      <p style={{ maxWidth: 560, fontSize: 16, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {message.message}
      </p>
      <div className="row wr" style={{ margin: "28px 0 20px" }}>
        {phone && (
          <>
            <a href={`tel:${phone}`} className="btn pri">
              <Icon name="call" size={18} />
              Call
            </a>
            <a
              href={enquiryChat(message, phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn sec2"
            >
              <Icon name="chat" size={18} />
              WhatsApp
            </a>
          </>
        )}
        {message.email && (
          <a href={`mailto:${message.email}`} className="btn sec2">
            <Icon name="mail" size={18} />
            Email
          </a>
        )}
      </div>
      <div style={{ borderTop: "1px solid #DDE2EE", paddingTop: 20 }}>
        {message.answeredAt && (
          <p className="mut" style={{ marginBottom: 14 }}>
            Answered by {message.answeredByName}, {dateTime(String(message.answeredAt))}
          </p>
        )}
        <button
          type="button"
          className="btn sec2"
          aria-disabled={saving}
          onClick={() => void setAnswered(!message.answeredAt)}
        >
          <Icon name={message.answeredAt ? "back" : "check"} size={18} />
          {saving
            ? "Saving…"
            : message.answeredAt
              ? "Move back to “To answer”"
              : "Mark as answered"}
        </button>
        {failed && (
          <p className="hint e" role="alert" style={{ marginTop: 12 }}>
            {failed} It may be out of date.
          </p>
        )}
      </div>
    </>
  );
}
