import { Overlay } from "@/components/fx/overlay";

/** Asks before something is deleted for good, and shows what it is. */
export function DeleteDialog({
  label,
  name,
  picture,
  tile,
  action,
  busy,
  ready = true,
  extra,
  onDelete,
  onClose,
  children,
}: {
  label: string;
  name: string;
  picture: React.ReactNode;
  tile?: string | null;
  /** What the red button says. Left out when it can't be deleted yet. */
  action?: string;
  busy: boolean;
  ready?: boolean;
  /** A safer choice, shown before the red button. */
  extra?: React.ReactNode;
  onDelete: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Overlay label={label} className="dlg" onClose={() => !busy && onClose()}>
      <div className="ask-delete">
        <span className="t" style={{ background: tile ?? "#F4F6FB" }}>
          {picture}
        </span>
        <h2 className="h2">Delete {name}?</h2>
      </div>
      {children}
      <div className="row wr" style={{ marginTop: 24 }}>
        {extra}
        {action && (
          <button type="button" className="btn red" disabled={busy || !ready} onClick={onDelete}>
            {busy ? "Deleting…" : action}
          </button>
        )}
        <button type="button" className="btn" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
    </Overlay>
  );
}
