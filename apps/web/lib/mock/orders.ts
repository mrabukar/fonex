import type { Order, OrderItem, OrderStage, PaymentMethod, Shopper } from "./types";
import { sampleProducts } from "./catalogue";

// Every order, name and phone number here is made up.

function item(productId: string, colour: string, size = "", quantity = 1): OrderItem {
  const product = sampleProducts.find((p) => p.id === productId)!;
  const variant = product.colours.find((c) => c.name === colour)!;
  const chosen = product.sizes.find((s) => s.label === size) ?? product.sizes[0];
  return {
    productId,
    name: product.name,
    colour,
    size: chosen.label,
    quantity,
    unitPrice: chosen.price ?? 0,
    image: variant.image,
    tile: variant.tile,
  };
}

const steps: { stage: OrderStage; label: string }[] = [
  { stage: "to_confirm", label: "Order placed" },
  { stage: "ready", label: "Confirmed" },
  { stage: "with_driver", label: "Out for delivery" },
  { stage: "delivered", label: "Delivered" },
];

type Seed = {
  n: number;
  placedAt: string;
  stage: OrderStage;
  who: [string, string];
  items: OrderItem[];
  place?: [string, string];
  collect?: boolean;
  pay?: PaymentMethod;
  paid?: boolean;
  mine?: boolean;
};

function seed({
  n,
  placedAt,
  stage,
  who,
  items,
  place,
  collect,
  pay = "on_delivery",
  paid = false,
  mine = false,
}: Seed): Order {
  const reached = stage === "cancelled" ? 0 : steps.findIndex((s) => s.stage === stage);
  const start = new Date(placedAt).getTime();
  const history = steps.slice(0, reached + 1).map((s, i) => ({
    label: s.label,
    at: new Date(start + i * 3 * 60 * 60 * 1000).toISOString(),
  }));
  if (stage === "cancelled")
    history.push({
      label: "Cancelled",
      at: new Date(start + 7200000).toISOString(),
    });
  return {
    id: `FX-${String(n).padStart(6, "0")}`,
    placedAt,
    stage,
    items,
    customer: { name: who[0], phone: who[1], email: "" },
    delivery: {
      type: collect ? "collect" : "deliver",
      city: "Mogadishu",
      district: place?.[0] ?? "",
      landmark: place?.[1] ?? "",
      note: "",
      fee: collect ? 0 : 3,
    },
    payment: { method: pay, paid },
    missedCalls: 0,
    teamNote: "",
    history,
    mine,
  };
}

export const sampleShopper: Shopper = {
  name: "Sample Customer",
  phone: "+252 00 0000001",
  email: "customer@example.com",
  addresses: [
    {
      id: "home",
      label: "Home",
      city: "Mogadishu",
      district: "Hodan",
      landmark: "Next to the sample school",
    },
  ],
  notifications: { orders: true, stock: true, prices: false, news: false },
};

const me: [string, string] = [sampleShopper.name, sampleShopper.phone];
const home: [string, string] = ["Hodan", "Next to the sample school"];

export const sampleOrders: Order[] = [
  seed({
    n: 8,
    placedAt: "2026-12-25T07:40:00Z",
    stage: "to_confirm",
    who: ["Customer Eight", "+252 00 0000008"],
    place: ["Wadajir", "Opposite the sample market"],
    items: [
      item("kxd-a5", "Orange", "4+64GB"),
      item("t-clip-210", "Rose gold"),
      item("solar-stand-fan", "Black"),
    ],
  }),
  seed({
    n: 7,
    placedAt: "2026-12-25T06:15:00Z",
    stage: "to_confirm",
    who: ["Customer Seven", "+252 00 0000007"],
    collect: true,
    pay: "mobile_money",
    items: [item("t-clip-210", "Rose gold")],
  }),
  seed({
    n: 6,
    placedAt: "2026-12-24T15:20:00Z",
    stage: "to_confirm",
    who: ["Customer Six", "+252 00 0000006"],
    place: ["Hamar Weyne", "Behind the sample mosque"],
    pay: "card",
    paid: true,
    items: [item("kxd-15c", "Mint green", "4+128GB")],
  }),
  seed({
    n: 5,
    placedAt: "2026-12-24T09:05:00Z",
    stage: "ready",
    who: ["Customer Five", "+252 00 0000005"],
    place: ["Yaqshid", "Near the sample junction"],
    items: [item("solar-stand-fan", "Black")],
  }),
  seed({
    n: 4,
    placedAt: "2026-12-23T12:30:00Z",
    stage: "ready",
    who: ["Customer Four", "+252 00 0000004"],
    place: ["Daynile", "Beside the sample pharmacy"],
    pay: "mobile_money",
    paid: true,
    items: [item("fonex-105", "Charcoal", "", 2)],
  }),
  seed({
    n: 3,
    placedAt: "2026-12-23T08:10:00Z",
    stage: "with_driver",
    who: me,
    place: home,
    mine: true,
    items: [
      item("kxd-a5", "Orange", "4+128GB"),
      item("t-clip-210", "Rose gold"),
      item("solar-stand-fan", "Black"),
    ],
  }),
  seed({
    n: 2,
    placedAt: "2026-12-20T10:45:00Z",
    stage: "delivered",
    who: me,
    place: home,
    mine: true,
    paid: true,
    items: [item("white-laser-flashlight", "Black")],
  }),
  seed({
    n: 1,
    placedAt: "2026-12-18T14:00:00Z",
    stage: "cancelled",
    who: ["Customer One", "+252 00 0000009"],
    place: ["Karaan", "Near the sample beach road"],
    items: [item("fonex-touch-keypad", "Green")],
  }),
];
