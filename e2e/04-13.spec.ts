import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test.describe("Agenda Rapat & Daftar Hadir (E2E)", () => {
  test("TC-E2E-13: Form Buat Agenda Rapat & halaman detail daftar hadir rapat", async ({
    page,
  }) => {
    await loginAs(page, "Kaprodi");
    await page.goto("/rapat");
    await expect(page).toHaveURL(/\/rapat/);

    const createBtn = page.getByRole("button", {
      name: /Buat Agenda Rapat/i,
    });
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    await expect(
      page.getByRole("dialog").getByText(/Buat Agenda Rapat/i),
    ).toBeVisible();
    await page.getByRole("button", { name: /Batal/i }).click();

    const hadirLink = page
      .getByRole("link", { name: /Lihat Daftar Hadir/i })
      .first();
    await expect(hadirLink).toBeVisible();
    await hadirLink.click();

    await expect(page).toHaveURL(/\/rapat\/.+/);
    await expect(page.getByRole("tab", { name: /Semua/i })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Hadir/i })).toBeVisible();
  });
});
