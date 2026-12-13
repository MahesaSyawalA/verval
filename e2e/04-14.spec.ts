import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test.describe("Notulensi Final & Arsip U-A-N-G (E2E)", () => {
  test("TC-E2E-14: Arsip rapat menampilkan kelengkapan U-A-N-G dan detail notulensi Final", async ({
    page,
  }) => {
    await loginAs(page, "Kaprodi");
    await page.goto("/arsip");
    await expect(page).toHaveURL(/\/arsip/);

    await expect(page.getByText(/Lengkap/i).first()).toBeVisible();

    const detailLink = page
      .getByRole("link", { name: /Lihat Detail|Buka Arsip/i })
      .first();
    await expect(detailLink).toBeVisible();
    await detailLink.click();

    await expect(page).toHaveURL(/\/arsip\/.+/);
    await expect(page.getByText(/Notulensi/i).first()).toBeVisible();
  });
});
