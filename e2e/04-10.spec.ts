import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/auth";

test.describe("Verifikasi Tiket & Guard Kuota (E2E)", () => {
  test("TC-E2E-10: Tombol 'Setujui · Tandai Tercapai' nonaktif sampai kuota bukti terpenuhi", async ({
    page,
  }) => {
    await loginAs(page, "Kaprodi");
    await page.goto("/tiket");
    await expect(page).toHaveURL(/\/tiket/);

    const waitingTab = page.getByRole("tab", { name: /Menunggu Verifikasi/i });
    if (await waitingTab.isVisible()) {
      await waitingTab.click();
    }

    const detailLink = page
      .getByRole("link", { name: /Verifikasi|Detail/i })
      .first();
    await expect(detailLink).toBeVisible();
    await detailLink.click();

    await expect(page).toHaveURL(/\/tiket\/.+/);
    const approveAllBtn = page.getByRole("button", {
      name: /Setujui · Tandai Tercapai/i,
    });
    await expect(approveAllBtn).toBeVisible();
    await expect(approveAllBtn).toBeDisabled();
  });
});
