/** What is wrong with a phone number, or an empty string. */
export function phoneError(phone: string) {
  const digits = phone.replace(/\D/g, "").length;
  if (!digits) return "Add a phone number, so we can reach you.";
  if (digits < 9) return "This number looks too short. Check it and try again.";
  return "";
}
