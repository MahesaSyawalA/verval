import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test.describe("Isolasi Data Dashboard Personal Dosen (E2E)", () => {
  test("TC-E2E-11: Dashboard Dosen hanya menampilkan data milik dosen yang login", async ({
    page,
  }) => {
    await loginAs(page, "Dosen");
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/);

    await expect(
      page.getByText(/Ringkasan Kinerja SKP Saya/i),
    ).toBeVisible();
    await expect(page.getByText(/Tugas Saya/i).first()).toBeVisible();
    await expect(page.getByText(/Target Tercapai/i).first()).toBeVisible();

    // Pastikan peringkat dosen (khusus Kaprodi) tidak muncul di dashboard Dosen
    await expect(page.getByText(/Paling Produktif/i)).toHaveCount(0);
  });
});
