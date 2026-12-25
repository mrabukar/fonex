import type { Enquiry } from "./types";

// Every name, number and message here is made up.
export const sampleEnquiries: Enquiry[] = [
  {
    id: "e4",
    receivedAt: "2026-12-25T06:50:00Z",
    name: "Enquirer Four",
    phone: "+252 00 0000014",
    email: "four@example.com",
    topic: "Asking for a price",
    message:
      "Hello, I am opening a small phone shop. How much is the security stand if I take six of them, and do you have them now?",
    productId: "security-display-stand",
    answered: false,
  },
  {
    id: "e3",
    receivedAt: "2026-12-24T16:05:00Z",
    name: "Enquirer Three",
    phone: "+252 00 0000013",
    email: "",
    topic: "General question",
    message: "Do you repair phones that were bought somewhere else?",
    productId: null,
    answered: false,
  },
  {
    id: "e2",
    receivedAt: "2026-12-22T11:30:00Z",
    name: "Enquirer Two",
    phone: "+252 00 0000012",
    email: "two@example.com",
    topic: "Asking for a price",
    message: "I need ten A5 sign holders for my counter. What is the price for ten?",
    productId: "a5-acrylic-sign-holder",
    answered: true,
  },
  {
    id: "e1",
    receivedAt: "2026-12-21T08:20:00Z",
    name: "Enquirer One",
    phone: "+252 00 0000011",
    email: "",
    topic: "Spare parts and support",
    message: "I am looking for a new screen for a KXD phone. Can you check if you have it?",
    productId: null,
    answered: true,
  },
];

export const enquiryTopics = [
  "Asking for a price",
  "Buying products",
  "Spare parts and support",
  "General question",
];
