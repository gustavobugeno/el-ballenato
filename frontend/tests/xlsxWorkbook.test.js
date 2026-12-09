import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import {
  formatAppDateTime,
  getCalendarDate,
  localDateTimeInputToIso,
} from "../src/utils/dateTime.js";
import { createXlsxWorkbook } from "../src/utils/xlsxWorkbook.js";

test("creates an Excel workbook with escaped text and numeric cells", () => {
  const files = unzipSync(createXlsxWorkbook([
    ["Producto", "Cantidad"],
    ["Merluza & <fresca>", 5],
  ]));
  const worksheet = strFromU8(files["xl/worksheets/sheet1.xml"]);

  assert.ok(files["[Content_Types].xml"]);
  assert.match(strFromU8(files["xl/workbook.xml"]), /name="Movimientos"/);
  assert.match(worksheet, /Merluza &amp; &lt;fresca&gt;/);
  assert.match(worksheet, /<c r="B2"><v>5<\/v><\/c>/);
});

test("formats and interprets movement dates in the Santiago timezone", () => {
  assert.equal(getCalendarDate("2026-12-10T02:00:00.000Z"), "2026-12-09");
  assert.equal(
    localDateTimeInputToIso("2026-12-09T12:00"),
    "2026-12-09T15:00:00.000Z",
  );
  assert.match(formatAppDateTime("2026-12-10T02:00:00.000Z"), /09-12-2026/);
});
