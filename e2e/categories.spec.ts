import { expect, test, type Page } from "@playwright/test";
import { createCategory, inList, showCategory, unique } from "./helpers";

// Category names avoid words like "list" and "title", which other tests
// look up by label.

const addForm = (page: Page) => page.locator("form", { has: page.getByLabel("Title") });
const bookRow = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title });

async function addBook(page: Page, title: string) {
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add book" }).click();
  await expect(inList(page, "Want to read", title)).toBeVisible();
}

test("create, rename and refuse a duplicate category", async ({ page }) => {
  const name = unique("Sci-fi");
  const renamed = unique("Space opera");

  await createCategory(page, name);
  await page.getByLabel(`Name of ${name}`).fill(renamed);
  await page
    .getByRole("listitem")
    .filter({ has: page.getByLabel(`Name of ${name}`) })
    .getByRole("button", { name: "Rename" })
    .click();
  await expect(page.getByLabel(`Name of ${renamed}`)).toHaveValue(renamed);

  await page.getByLabel("New category").fill(`  ${renamed.toUpperCase()} `);
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(
    page.getByText(`You already have a category called ${renamed.toUpperCase()}.`),
  ).toHaveRole("alert");
  await expect(page.getByLabel("New category")).toHaveValue(renamed.toUpperCase());
});

test("a book added in a category view goes in that category", async ({ page }) => {
  const name = unique("Classics");
  const title = unique("Emma");

  await createCategory(page, name);
  await page.getByRole("link", { name: "Back to your books" }).click();
  await showCategory(page, name);
  await expect(addForm(page).getByRole("checkbox", { name })).toBeChecked();
  await addBook(page, title);
  await expect(bookRow(page, title)).toContainText(name);
  await page.screenshot({ path: "test-results/categories.png" });

  await showCategory(page, "All books");
  await expect(inList(page, "Want to read", title)).toBeVisible();
  await expect(addForm(page).getByRole("checkbox", { name })).not.toBeChecked();
  await showCategory(page, "No category");
  await expect(page.getByText(title)).toHaveCount(0);
});

test("change a book's categories from its row", async ({ page }) => {
  const first = unique("Fantasy");
  const second = unique("Book club");
  const title = unique("The Hobbit");

  await createCategory(page, first);
  await createCategory(page, second);
  await page.goto("/");
  await addBook(page, title);

  const row = bookRow(page, title);
  await page.getByLabel(`Categories for ${title}`).click();
  await row.getByRole("checkbox", { name: first }).check();
  await row.getByRole("checkbox", { name: second }).check();
  await row.getByRole("button", { name: "Save categories" }).click();
  // Listed by name, and "Book club" sorts before "Fantasy".
  await expect(row).toContainText(`${second}, ${first}`);

  await showCategory(page, first);
  await expect(inList(page, "Want to read", title)).toBeVisible();
  await showCategory(page, second);
  await expect(inList(page, "Want to read", title)).toBeVisible();
  await showCategory(page, "No category");
  await expect(page.getByText(title)).toHaveCount(0);

  await showCategory(page, "All books");
  await page.getByLabel(`Categories for ${title}`).click();
  await row.getByRole("checkbox", { name: first }).uncheck();
  await row.getByRole("checkbox", { name: second }).uncheck();
  await row.getByRole("button", { name: "Save categories" }).click();
  // Its checkbox labels still name the categories, so look for the list of names.
  await expect(row).not.toContainText(`${second}, ${first}`);
  await showCategory(page, "No category");
  await expect(inList(page, "Want to read", title)).toBeVisible();
});

test("delete a category after confirming; its books stay", async ({ page }) => {
  const name = unique("Mystery");
  const title = unique("Rebecca");

  await createCategory(page, name);
  await page.goto("/");
  await showCategory(page, name);
  const categoryUrl = page.url();
  await addBook(page, title);

  await page.getByRole("link", { name: "Manage categories" }).click();
  await page.getByRole("link", { name: `Delete ${name}` }).click();
  const confirm = page.getByRole("region", { name: `Delete ${name}?` });
  await expect(confirm).toContainText("Its 1 book stays in your collection.");
  await confirm.getByRole("button", { name: "Delete category" }).click();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByLabel(`Name of ${name}`)).toHaveCount(0);

  // The old category link now shows all books.
  await page.goto(categoryUrl);
  await expect(inList(page, "Want to read", title)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Categories" }).locator('[aria-current="page"]'),
  ).toContainText("All books");
});

test("cancelling a delete keeps the category", async ({ page }) => {
  const name = unique("Poetry");

  await createCategory(page, name);
  await page.getByRole("link", { name: `Delete ${name}` }).click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByLabel(`Name of ${name}`)).toBeVisible();
  await page.screenshot({ path: "test-results/manage-categories.png", fullPage: true });
});

test("import from a category view puts new and owned books in it", async ({ page }) => {
  const name = unique("Horror");
  const owned = unique("Dracula");
  const fresh = unique("Carrie");

  await createCategory(page, name);
  await page.goto("/");
  await addBook(page, owned);
  await showCategory(page, name);
  await page.getByRole("link", { name: "Import books" }).click();
  await expect(page.getByLabel("Category").locator("option:checked")).toHaveText(name);

  await page.getByLabel("CSV file").setInputFiles({
    name: "books.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`title\n${fresh}\n${owned}\n`),
  });
  await page.getByRole("button", { name: "Import books" }).click();
  const status = page.getByRole("status");
  await expect(status).toContainText(`Imported 1 book into ${name}.`);
  await expect(status.getByRole("listitem")).toHaveText([
    `Line 3: already on your lists, added to ${name}`,
  ]);

  await page.getByRole("link", { name: "Back to your books" }).click();
  await showCategory(page, name);
  await expect(inList(page, "Want to read", fresh)).toBeVisible();
  await expect(inList(page, "Want to read", owned)).toBeVisible();
});
