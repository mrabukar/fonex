import { toPhone, type AdminEnquiry } from "@fonex/shared";
import { whatsAppLink } from "./branches";

export const ENQUIRIES = "/api/admin/enquiries";

const CHANGED = "fonex-enquiries-changed";

/** Tells the menu to count the messages to answer again. */
export const enquiriesChanged = () => window.dispatchEvent(new Event(CHANGED));

export function onEnquiriesChanged(run: () => void) {
  window.addEventListener(CHANGED, run);
  return () => window.removeEventListener(CHANGED, run);
}

export const aboutText = (enquiry: AdminEnquiry) => enquiry.product?.name ?? enquiry.interest;

/** Null without a usable number. Messages from the old site have it written in any way. */
export const enquiryPhone = ({ phone }: AdminEnquiry) => (phone ? toPhone(phone) : null);

export const enquiryChat = (enquiry: AdminEnquiry, phone: string) =>
  whatsAppLink(
    phone,
    `Hi ${enquiry.name.trim().split(/\s+/)[0]}, this is Fonex about your message: ${aboutText(enquiry)}.`,
  );
