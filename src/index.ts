import express from "express";
import { PrismaClient, Slot } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.PORT) || 3000;

app.get(["/health", "/api/v1/health"], (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Assumed hours (India time): breakfast 7-11, lunch 12-15. Confirm with the client.
function slotsOnSale(now = new Date()): Slot[] {
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata",
  }).format(now));
  if (hour >= 7 && hour < 11) return ["ALL_DAY", "BREAKFAST", "BREAKFAST_LUNCH"];
  if (hour >= 12 && hour < 15) return ["ALL_DAY", "LUNCH", "BREAKFAST_LUNCH"];
  return ["ALL_DAY"];
}

// {id} is the outlet's number: see /menu/:code for it
app.get("/api/v1/outlets/:id/menu", async (req, res) => {
  const id = Number(req.params.id);
  const site = Number.isInteger(id) && id > 0 && id < 2147483647
    ? await prisma.site.findFirst({ where: { id, tenant: { code: "plateful" } } })
    : null;
  if (!site) return void res.status(404).json({ error: "not found" });
  res.json(await prisma.menuItem.findMany({
    where: { siteId: site.id, isActive: true, slot: { in: slotsOnSale() } },
    include: { counter: true },
    orderBy: { name: "asc" },
  }));
});

// For checking a row against the file, e.g. /menu/P301
app.get("/menu/:code", async (req, res) => {
  const item = await prisma.menuItem.findFirst({
    where: { code: req.params.code.toUpperCase(), site: { tenant: { code: "plateful" } } },
    include: { site: true, counter: true },
  });
  if (!item) return void res.status(404).json({ error: "not found" });
    const sameItem = await prisma.menuItem.findMany({
    where: {
      name: item.name,
      counter: { name: item.counter.name },
      site: { tenantId: item.site.tenantId },
    },
    include: { site: true },
  });
  res.json({
    ...item,
    outletPrices: sameItem.map((i) => ({
      outlet: i.site.code,
      code: i.code,
      pricePaise: i.pricePaise,
      slot: i.slot,
    })),
  });
});

app.listen(port, "0.0.0.0", () => console.log(`Listening on ${port}`));
