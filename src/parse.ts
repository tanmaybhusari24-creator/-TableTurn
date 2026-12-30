const STATIONS: Record<string, string> = {
  "north indian": "North Indian", ni: "North Indian",
  "south indian": "South Indian", si: "South Indian",
  chinese: "Chinese", ch: "Chinese",
  biryani: "Biryani", br: "Biryani",
  chaat: "Chaat", ct: "Chaat",
  juice: "Juice", ju: "Juice",
  coffee: "Coffee", cf: "Coffee",
  "healthy bowls": "Healthy Bowls", hb: "Healthy Bowls",
};

const text = (v: unknown) => String(v ?? "").trim();

export function parseRow(cells: unknown[]) {
  const [code, outlet, counter, item, rawPrice, veg, slot, activeFlag] = cells.map(text);
  const notes: string[] = [];

  const station = STATIONS[counter.toLowerCase()];
  if (!station) throw new Error(`${code}: unknown counter "${counter}"`);

  const name = item.toLowerCase()
    .replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase())
    .replace(/^Abc /, "ABC ");

  // Accepts 140, "Rs 110", "40/-" and "140 incl GST"
  const digits = rawPrice.match(/\d+/)?.[0];
  const price = digits ? Number(digits) : null;
  if (price === null) notes.push("no price: loaded as not sellable");
  else if (rawPrice !== digits) notes.push(`price "${rawPrice}" read as ${price}`);

  let isVeg = ["v", "veg"].includes(veg.toLowerCase());
  if (isVeg && /chicken|mutton|egg/i.test(name)) {
    isVeg = false;
    notes.push(`marked "${veg}" in file: changed to non-veg, confirm with client`);
  }

  const SLOTS: Record<string, "BREAKFAST" | "LUNCH" | "BREAKFAST_LUNCH" | "ALL_DAY"> = {
    breakfast: "BREAKFAST", lunch: "LUNCH", "b/l": "BREAKFAST_LUNCH", "all day": "ALL_DAY", "": "ALL_DAY",
  };
  const mappedSlot = SLOTS[slot.toLowerCase()];
  if (!mappedSlot) throw new Error(`${code}: unknown slot "${slot}"`);
  if (!slot) notes.push("blank slot: set to all day (DEC-007)");

  return {
    code,
    outlet,
    station,
    item: {
      name,
      pricePaise: price === null ? null : price * 100,
      vegType: isVeg ? ("VEG" as const) : ("NON_VEG" as const),
      slot: mappedSlot,
      isActive: activeFlag === "Y" && price !== null,
    },
    notes,
  };
}
