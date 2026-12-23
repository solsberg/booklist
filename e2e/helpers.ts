import { expect, type Page } from "@playwright/test";

/** Finds a book by its title within one of the reading lists on the home page. */
export const inList = (page: Page, list: string, title: string) =>
  page.getByRole("region", { name: list, exact: true }).getByText(title);

/** A name or title that is new on each run, since the test database is kept. */
export const unique = (name: string) => `${name} ${crypto.randomUUID()}`;

/** Creates a category on the categories page. */
export async function createCategory(page: Page, name: string) {
  await page.goto("/categories");
  await page.getByLabel("New category").fill(name);
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByLabel(`Name of ${name}`)).toBeVisible();
}

/** Clicks a choice in the home page's category nav, such as "All books". */
export async function showCategory(page: Page, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await page
    .getByRole("navigation", { name: "Categories" })
    .getByRole("link", { name: new RegExp(`^${escaped} \\d+$`) })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Categories" }).locator('[aria-current="page"]'),
  ).toContainText(name);
}
