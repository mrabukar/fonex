import type { IconName } from "@/components/fx/icon";
import type { Partner } from "./types";

type Kind = {
  type: Partner["type"];
  one: string;
  many: string;
  /** For filters and other small places. */
  short: string;
  text: string;
  icon: IconName;
  tile: string;
};

export const partnerKinds: Kind[] = [
  {
    type: "manufacturer",
    one: "Manufacturer",
    many: "Manufacturers",
    short: "Manufacturers",
    text: "Authentic smartphones and accessories, sourced directly from the brands that make them.",
    icon: "phone",
    tile: "#E6E5F4",
  },
  {
    type: "retailer",
    one: "Local retailer",
    many: "Local retailers",
    short: "Local retailers",
    text: "Reliable stock and competitive pricing for Somali businesses, so they can serve their customers and grow.",
    icon: "store",
    tile: "#FBE3D2",
  },
  {
    type: "tech_provider",
    one: "Technology provider",
    many: "Technology providers",
    short: "Technology",
    text: "Logistics and IT firms that help keep our supply chain efficient and dependable.",
    icon: "truck",
    tile: "#DFE9E2",
  },
  {
    type: "community",
    one: "Community organization",
    many: "Community organizations",
    short: "Community",
    text: "Digital inclusion projects that bring technology to students and entrepreneurs.",
    icon: "heart",
    tile: "#FFF3C4",
  },
];

export const kindOf = (type: Partner["type"]) => partnerKinds.find((k) => k.type === type)!;
