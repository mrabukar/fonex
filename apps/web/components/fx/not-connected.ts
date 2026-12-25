import { toast } from "sonner";

/** For buttons that need the backend before they can do anything. */
export function notConnected(what: string) {
  toast(`${what} will work once the backend is connected.`);
}
