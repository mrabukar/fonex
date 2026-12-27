import { toPhone } from "@fonex/shared";

/** What is wrong with a phone number, or an empty string. */
export function phoneError(phone: string) {
  if (!phone.trim()) return "Add a phone number, so we can reach you.";
  if (!toPhone(phone))
    return "Check this number. It should look like 061 234 5678, or start with + for other countries.";
  return "";
}
