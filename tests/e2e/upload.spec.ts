import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});
test("konversi multi-sheet sampai hasil", async ({ page }) => {
  await page.route("**/api/upload/init", (r) =>
    r.fulfill({
      json: {
        receipt: "0".repeat(64),
        uploadUrl: "https://www.googleapis.com/upload/mock",
      },
    }),
  );
  let uploaded: Buffer | null = null;
  await page.route("https://www.googleapis.com/upload/mock", (r) =>
    r.request().headers()["content-range"]?.includes("*")
      ? r.fulfill({ status: 308 })
      : ((uploaded = r.request().postDataBuffer()),
        r.fulfill({ json: { id: "contoh" } })),
  );
  await page.route("**/api/upload/finalize", (r) =>
    r.fulfill({
      json: {
        id: "contoh",
        name: "multi",
        webViewLink: "https://docs.google.com/spreadsheets/d/contoh/edit",
      },
    }),
  );
  await page
    .getByLabel("Pilih file Excel atau CSV")
    .setInputFiles("tests/fixtures/multi.xlsx");
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.getByRole("button", { name: "Buat spreadsheet" }).click();
  await expect(
    page.getByRole("link", { name: "Buka di Google Sheets" }),
  ).toBeVisible();
  expect(uploaded).toEqual(readFileSync("tests/fixtures/multi.xlsx"));
});
test("menolak executable berkedok XLSX", async ({ page }) => {
  await page.getByLabel("Pilih file Excel atau CSV").setInputFiles({
    name: "palsu.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from("MZ executable"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "tidak sesuai" }),
  ).toBeVisible();
});

test("menolak tipe salah pada API anonim", async ({ page }) => {
  const invalid = await page.request.post("/api/upload/init", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { fileName: "bad.exe", mimeType: "", size: 42 },
  });
  expect(invalid.status()).toBe(415);
  expect((await invalid.json()).error.code).toBe("UNSUPPORTED_TYPE");
});
