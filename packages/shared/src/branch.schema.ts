import { z } from "zod";

/** Empty text is saved as nothing. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .transform((text) => text || null)
    .nullable();

const phone = optionalText(24).refine(
  (value) => value === null || /^\+\d{8,15}$/.test(value.replace(/[\s()-]/g, "")),
  "Start with the country code, like +252 61 234 5678",
);

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time")
  .nullable();

/** A box around Somalia. It catches swapped numbers, not places just over the border. */
export const SOMALIA = { south: -2, north: 12.5, west: 40.5, east: 51.6 };
const outside = "This isn’t in Somalia. Check the numbers and their order";

export const branchSchema = z
  .object({
    name: z.string().trim().min(1, "Add a name first").max(60, "Use 60 characters or fewer"),
    city: z.string().trim().min(1, "Add the city").max(60, "Use 60 characters or fewer"),
    address: optionalText(200),
    phone,
    whatsapp: phone,
    /** 0 is Sunday and 6 is Saturday. */
    openDays: z
      .array(z.number().int().min(0).max(6))
      .max(7)
      .refine((days) => new Set(days).size === days.length, "A day is there twice"),
    /** Mogadishu time, as 08:30. */
    opensAt: time,
    closesAt: time,
    latitude: z.number().min(SOMALIA.south, outside).max(SOMALIA.north, outside).nullable(),
    longitude: z.number().min(SOMALIA.west, outside).max(SOMALIA.east, outside).nullable(),
    imageUrl: z.string().min(1).max(500).nullable(),
    active: z.boolean(),
  })
  .superRefine((branch, ctx) => {
    const problem = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if ((branch.latitude === null) !== (branch.longitude === null))
      problem("latitude", "A map position needs both numbers");
    if ((branch.opensAt === null) !== (branch.closesAt === null))
      problem("closesAt", "Add both an opening and a closing time");
    if (branch.opensAt && branch.closesAt && branch.closesAt <= branch.opensAt)
      problem("closesAt", "Closing must be later than opening");
    if (branch.active)
      for (const { field, label } of branchNeeds(branch)) problem(field, `Add ${label}`);
  });

/** Only what changes, so two people choosing products at once don't undo each other. */
export const branchProductsSchema = z
  .object({
    add: z.array(z.string().min(1)).max(2000).default([]),
    remove: z.array(z.string().min(1)).max(2000).default([]),
  })
  .refine(({ add, remove }) => !add.some((id) => remove.includes(id)), {
    message: "A product can’t be added and removed at once",
  });

export const branchActiveSchema = z.object({ active: z.boolean() });

type Details = Pick<
  z.output<typeof branchSchema>,
  "address" | "phone" | "whatsapp" | "openDays" | "opensAt" | "closesAt" | "latitude"
>;

/** What a branch still needs before shoppers can see it. The photo is optional. */
export function branchNeeds(branch: Details) {
  return [
    { field: "address", label: "an address", missing: !branch.address },
    {
      field: "phone",
      label: "a phone or WhatsApp number",
      missing: !branch.phone && !branch.whatsapp,
    },
    {
      field: "openDays",
      label: "opening hours",
      missing: !branch.openDays.length || !branch.opensAt || !branch.closesAt,
    },
    { field: "latitude", label: "a map position", missing: branch.latitude === null },
  ].filter((need) => need.missing);
}

export type BranchInput = z.output<typeof branchSchema>;
export type BranchProductsInput = z.output<typeof branchProductsSchema>;
export type AdminBranch = BranchInput & { id: string; productCount: number };
/** A branch as shoppers see it. */
export type ShopBranch = Omit<BranchInput, "active"> & { id: string };
