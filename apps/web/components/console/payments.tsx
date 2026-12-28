"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  dialCode,
  receiverHelp,
  toReceiver,
  wallets,
  walletValues,
  type AdminPayments,
  type PayAccount,
  type Wallet,
} from "@fonex/shared";
import { toast } from "sonner";
import { WalletMark } from "@/components/fx/wallet-mark";
import { apiClient } from "@/lib/api-client";
import { dateTime } from "@/lib/format";
import { phoneText } from "@/lib/orders";
import { MoreNav } from "./console-nav";
import { messageOf } from "./message-of";
import { PayTabs } from "./payments-received";

const PATH = "/api/admin/payments";

type Branch = AdminPayments["branches"][number];
type Save = (send: () => Promise<AdminPayments>, done: string) => Promise<boolean>;

/** Where customers send their money. A number is only offered after a real test payment. */
export function Payments() {
  const [data, setData] = useState<AdminPayments | null>(null);
  const [failed, setFailed] = useState("");
  /** Known at once, so a fast second press does nothing. */
  const sending = useRef(false);

  const load = useCallback(async () => {
    try {
      setData(await apiClient.get<AdminPayments>(PATH));
      setFailed("");
    } catch (err) {
      setFailed(messageOf(err, "The payments didn’t load. Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    // State is only set after the request comes back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const save: Save = async (send, done) => {
    if (sending.current) return false;
    sending.current = true;
    try {
      setData(await send());
      toast.success(done);
      return true;
    } catch (err) {
      toast.error(messageOf(err, "That wasn’t saved. Check your connection and try again."));
      return false;
    } finally {
      sending.current = false;
    }
  };

  return (
    <>
      <MoreNav />
      <div className="ahd">
        <div>
          <h1 className="h1">Payments</h1>
          <p className="mut" style={{ marginTop: 6, maxWidth: 640 }}>
            The numbers customers send their money to. Each one needs a real test payment of $1
            before customers see it.
          </p>
        </div>
      </div>
      <PayTabs />

      {failed && (
        <div className="row wr" role="alert" style={{ marginBottom: 20 }}>
          <p className="hint e">{failed}</p>
          <button type="button" className="btn sec2 s" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {!data && !failed && (
        <p className="mut" role="status">
          Loading payments…
        </p>
      )}

      {data && (
        <>
          <div className="pays" style={{ marginTop: 22 }}>
            <section>
              <div className="pay-row">
                <h2 className="pay-name">
                  <WalletMark method="on_delivery" />
                  Pay on delivery
                </h2>
                <p className="mut">When the order arrives or is picked up.</p>
                <span className="tag g">Always on</span>
              </div>
            </section>
            {walletValues.map((wallet) => (
              <WalletNumbers key={wallet} wallet={wallet} data={data} save={save} />
            ))}
          </div>

          {data.changes.length > 0 && (
            <section style={{ marginTop: 44, maxWidth: 760 }}>
              <h2 className="h2">Changes</h2>
              <p className="mut" style={{ margin: "6px 0 18px" }}>
                Your team gets an email about each one.
              </p>
              <ol className="stack" style={{ gap: 14 }}>
                {data.changes.map((c) => (
                  <li key={c.id}>
                    {c.text}
                    <p className="sm mut">
                      {c.userName}, {dateTime(String(c.createdAt))}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </>
  );
}

function WalletNumbers({
  wallet,
  data,
  save,
}: {
  wallet: Wallet;
  data: AdminPayments;
  save: Save;
}) {
  const [adding, setAdding] = useState(false);
  const own = data.accounts.filter((a) => a.wallet === wallet);
  const main = own.find((a) => a.branchId === null) ?? null;
  const branchAccounts = own.filter((a) => a.branchId !== null);
  const free = data.branches.filter((b) => !own.some((a) => a.branchId === b.id));
  return (
    <section>
      <NumberRow
        // A saved number starts with a closed form.
        key={main?.id ?? "main"}
        wallet={wallet}
        account={main}
        branch={null}
        save={save}
      />
      {branchAccounts.map((a) => (
        <NumberRow
          key={a.id}
          wallet={wallet}
          account={a}
          branch={data.branches.find((b) => b.id === a.branchId) ?? null}
          save={save}
        />
      ))}
      {adding ? (
        <NumberForm
          wallet={wallet}
          account={null}
          branches={free}
          save={save}
          onDone={() => setAdding(false)}
        />
      ) : (
        own.length > 0 &&
        free.length > 0 && (
          <button type="button" className="link pay-add" onClick={() => setAdding(true)}>
            Add a number for one branch
          </button>
        )
      )}
    </section>
  );
}

function NumberRow({
  wallet,
  account,
  branch,
  save,
}: {
  wallet: Wallet;
  account: PayAccount | null;
  branch: Branch | null;
  save: Save;
}) {
  const { name, company } = wallets[wallet];
  const [open, setOpen] = useState(false);
  const label = branch ? `${name}, ${branch.name}` : name;
  return (
    <>
      <div className={branch ? "pay-row sub" : "pay-row"}>
        {branch ? (
          <h3 className="b">{branch.name}</h3>
        ) : (
          <h2 className="pay-name">
            <WalletMark method={wallet} />
            {name}
          </h2>
        )}
        {account ? (
          <div>
            <b>{phoneText(account.receiver)}</b>
            <p className="sm mut">
              {account.holderName}.{" "}
              {branch ? "For pickup at this branch." : "For deliveries, and branches without one."}
            </p>
          </div>
        ) : (
          <p className="mut">
            {wallets[wallet].starts
              ? `Needs a ${company} number.`
              : "Needs a merchant ID. Customers pay in the app."}
          </p>
        )}
        <span
          className={account?.active ? "tag g" : account && !account.testedAt ? "tag w" : "tag m"}
        >
          {!account
            ? "Not set up"
            : account.active
              ? "On"
              : account.testedAt
                ? "Off"
                : "Needs a test"}
        </span>
        <div className="row pay-do">
          <button
            type="button"
            className="btn sec2 s"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "Close" : account ? "Edit" : "Add number"}
            <span className="sr"> {label}</span>
          </button>
          {account?.testedAt && (
            <button
              type="button"
              className={account.active ? "tgl on" : "tgl"}
              role="switch"
              aria-checked={account.active}
              aria-label={`Offer ${label} to customers`}
              onClick={() =>
                void save(
                  () =>
                    apiClient.patch(`${PATH}/${account.id}/active`, { active: !account.active }),
                  `${label} is ${account.active ? "off" : "on"}`,
                )
              }
            />
          )}
        </div>
      </div>
      {account && !account.testedAt && !open && (
        <TestIt key={account.receiver} account={account} label={label} save={save} />
      )}
      {open && (
        <NumberForm
          wallet={wallet}
          account={account}
          branches={null}
          save={save}
          onDone={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** One payment with this number proves that the money arrives, and shows the name customers see. */
function TestIt({ account, label, save }: { account: PayAccount; label: string; save: Save }) {
  const [busy, setBusy] = useState(false);
  const { wallet, receiver, holderName } = account;
  const code = dialCode(wallet, receiver, 100);
  return (
    <div className="pay-panel">
      <div>
        <h3 className="h3">Test it before customers use it</h3>
        <p className="mut" style={{ margin: "6px 0 12px" }}>
          {code
            ? "Dial this from another phone. It really sends $1."
            : `Send $1 to this number from another ${wallets[wallet].name} account.`}
        </p>
        {code && <p className="pay-code">{code}</p>}
        <p style={{ marginTop: 12 }}>
          Check that your phone shows the name <b>{holderName}</b>, and that the $1 arrives in the
          shop’s account.
        </p>
      </div>
      <button
        type="button"
        className="btn pri"
        aria-disabled={busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          await save(
            () => apiClient.post(`${PATH}/${account.id}/tested`, { receiver }),
            `Customers can now pay with ${label}`,
          );
          setBusy(false);
        }}
      >
        {busy ? "Saving…" : "The $1 arrived, switch it on"}
      </button>
    </div>
  );
}

function NumberForm({
  wallet,
  account,
  branches,
  save,
  onDone,
}: {
  wallet: Wallet;
  account: PayAccount | null;
  /** To choose from, for a new branch number. */
  branches: Branch[] | null;
  save: Save;
  onDone: () => void;
}) {
  const { name, starts } = wallets[wallet];
  const [branchId, setBranchId] = useState(account?.branchId ?? "");
  const [receiver, setReceiver] = useState(account ? phoneText(account.receiver) : "");
  const [holder, setHolder] = useState(account?.holderName ?? "");
  const [errors, setErrors] = useState({ branch: "", receiver: "", holder: "" });
  const [busy, setBusy] = useState(false);
  const id = `${wallet}-${account?.id ?? (branches ? "branch" : "main")}`;
  const next = toReceiver(wallet, receiver);
  const moves = account !== null && next !== null && next !== account.receiver;
  const what = starts ? "Number that receives the money" : "Merchant ID";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const wrong = {
      branch: branches && !branchId ? "Choose a branch." : "",
      receiver: next ? "" : receiverHelp(wallet),
      holder: holder.trim() ? "" : "Add the name customers will see.",
    };
    setErrors(wrong);
    const first = (["branch", "receiver", "holder"] as const).find((key) => wrong[key]);
    if (first) return document.getElementById(`${id}-${first}`)?.focus();
    setBusy(true);
    const saved = await save(
      () =>
        apiClient.put<AdminPayments>(PATH, {
          wallet,
          branchId: branchId || null,
          receiver,
          holderName: holder,
        }),
      !account || moves ? "Saved. Test it with $1 to switch it on." : "Saved",
    );
    setBusy(false);
    if (saved) onDone();
  }

  const field = (key: "receiver" | "holder", hint: string) => ({
    id: `${id}-${key}`,
    className: errors[key] ? "in err" : "in",
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": `${id}-${key}-hint`,
    hint: (
      <span id={`${id}-${key}-hint`} className={errors[key] ? "hint e" : "hint"}>
        {errors[key] || hint}
      </span>
    ),
  });
  const { hint: receiverHint, ...receiverField } = field("receiver", receiverHelp(wallet));
  const { hint: holderHint, ...holderField } = field("holder", `Exactly as ${name} shows it.`);

  return (
    <form className="pay-panel" onSubmit={submit} noValidate>
      <div className="pay-fields">
        {branches && (
          <div className="fld">
            <label htmlFor={`${id}-branch`}>Branch</label>
            <select
              id={`${id}-branch`}
              className={errors.branch ? "in err" : "in"}
              value={branchId}
              aria-invalid={Boolean(errors.branch)}
              onChange={(e) => setBranchId(e.target.value)}
            >
              <option value="">Choose a branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}, {b.city}
                </option>
              ))}
            </select>
            {errors.branch && <span className="hint e">{errors.branch}</span>}
          </div>
        )}
        <div className="fld">
          <label htmlFor={receiverField.id}>{what}</label>
          <input
            {...receiverField}
            inputMode={starts ? "tel" : "text"}
            autoComplete="off"
            maxLength={40}
            value={receiver}
            onChange={(e) => setReceiver(e.target.value)}
          />
          {receiverHint}
        </div>
        <div className="fld">
          <label htmlFor={holderField.id}>Name customers will see</label>
          <input
            {...holderField}
            autoComplete="off"
            maxLength={80}
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
          />
          {holderHint}
        </div>
      </div>
      {moves && (
        <p className="heads-up">
          A new number is off until you test it again. The change is saved below and emailed to the
          team.
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn pri" aria-disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
