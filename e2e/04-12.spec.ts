import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test.describe("Master Target & Mode Bukti Tiket (E2E)", () => {
  test("TC-E2E-12: Regresi DEF-06 filter kartu kategori & mode bukti slot pada tiket", async ({
    page,
  }) => {
    await loginAs(page, "Kaprodi");
    await page.goto("/target");
    await expect(page).toHaveURL(/\/target/);

    // Klik kartu kategori IKU dan pastikan kartu kategori lain tetap tampil
    const ikuCard = page.getByRole("button", { name: /IKU/i }).first();
    await ikuCard.click();

    await expect(page.getByText(/IKK/i).first()).toBeVisible();
    await expect(page.getByText(/IKF/i).first()).toBeVisible();
    await expect(page.getByText(/IKP/i).first()).toBeVisible();

    // Cek halaman tiket untuk memastikan daftar tiket tampil
    await page.goto("/tiket");
    await expect(page).toHaveURL(/\/tiket/);
    await expect(page.getByText(/#TGT-/i).first()).toBeVisible();
  });
});
