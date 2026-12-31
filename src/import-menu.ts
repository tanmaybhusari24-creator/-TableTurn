import ExcelJS from "exceljs";
import { writeFileSync } from "fs";
import { PrismaClient } from "@prisma/client";
import { parseRow } from "./parse";

const prisma = new PrismaClient();

async function main() {
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(process.argv[2]);
  const sheet = book.getWorksheet("MENU");
  if (!sheet) throw new Error("MENU sheet not found");

  const tenant = await prisma.tenant.upsert({
    where: { code: "plateful" }, update: {},
    create: { code: "plateful", name: "Plateful Food Courts" },
  });
  const seen = new Set<string>();
  const report = ["row,code,result,notes"];

  for (let n = 2; n <= sheet.rowCount; n++) {
    const cells = Array.from({ length: 8 }, (_, i) => sheet.getRow(n).getCell(i + 1).value);
    if (!cells[0]) continue;
    const { code, outlet, station, item, notes } = parseRow(cells);
    if (seen.has(`${outlet}|${code}`)) {
      report.push(`${n},${code},DEDUPLICATED,"repeated code"`);
      continue;
    }
    seen.add(`${outlet}|${code}`);

    const site = await prisma.site.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: outlet } },
      update: {}, create: { tenantId: tenant.id, code: outlet },
    });
    const counter = await prisma.counter.upsert({
      where: { siteId_name: { siteId: site.id, name: station } },
      update: {}, create: { siteId: site.id, name: station },
    });
    const data = { ...item, counterId: counter.id };
    await prisma.menuItem.upsert({
      where: { siteId_code: { siteId: site.id, code } },
      update: data,
      create: { ...data, siteId: site.id, code },
    });

    const result = item.pricePaise === null ? "HELD_MISSING_PRICE" : "IMPORTED";
    report.push(`${n},${code},${result},"${notes.join("; ").replace(/"/g, '""')}"`);
  }

  writeFileSync("menu-report.csv", report.join("\n"));
  console.log(`Loaded ${seen.size} items. See menu-report.csv`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
