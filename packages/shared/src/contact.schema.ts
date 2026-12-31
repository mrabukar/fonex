import { z } from "zod";
import { optionalEmail, phoneField } from "./order.schema";

export const enquiryTopics = [
  "Asking for a price",
  "Buying products",
  "Spare parts and support",
  "General question",
];

/** What requests from the Partners page are about. */
export const PARTNERSHIP_TOPIC = "Partnership";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Add your name").max(80, "Use 80 characters or fewer"),
  phone: phoneField,
  email: optionalEmail,
  interest: z.string().trim().min(1, "Choose what it is about").max(100),
  message: z.string().trim().min(1, "Write your message").max(3000, "Use 3,000 characters or fewer"),
  productId: z.string().max(60).nullish(),
});

export type ContactInput = z.output<typeof contactSchema>;
