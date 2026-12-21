import { expect, test } from "@playwright/test";

test("home page loads and reads from the database", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Booklist");
  await expect(page.getByText(/^\d+ books? in the library$/)).toBeVisible();
});
