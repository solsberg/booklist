import { expect, test } from "@playwright/test";
import { inList } from "./helpers";

test("add a book by hand and move it between lists", async ({ page }) => {
  // The test database is kept between runs, so use a new title each time.
  const title = `Test book ${crypto.randomUUID()}`;

  await page.goto("/");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Author").fill("A. Writer");
  await page.getByRole("button", { name: "Add book" }).click();
  await expect(inList(page, "Want to read", title)).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("");

  await page.getByRole("button", { name: `Move ${title} to Reading` }).click();
  await expect(inList(page, "Reading", title)).toBeVisible();
  await expect(inList(page, "Want to read", title)).toHaveCount(0);

  await page.getByRole("button", { name: `Move ${title} to Read`, exact: true }).click();
  await expect(inList(page, "Read", title)).toBeVisible();

  await page.reload();
  await expect(inList(page, "Read", title)).toBeVisible();
  await page.screenshot({ path: "test-results/home.png" });
});

test("a blank title shows an error and keeps the author", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Title").fill("   ");
  await page.getByLabel("Author").fill("A. Writer");
  await expect(page.getByLabel("List")).toHaveValue("want_to_read");
  await page.getByLabel("List").selectOption("Reading");
  await page.getByRole("button", { name: "Add book" }).click();
  await expect(page.getByText("Enter a title.")).toBeVisible();
  await expect(page.getByLabel("Author")).toHaveValue("A. Writer");
  await expect(page.getByLabel("List")).toHaveValue("reading");
});
