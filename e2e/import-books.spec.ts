import { expect, test, type Page } from "@playwright/test";

// The test database is kept between runs, so each test uses new titles.
const uniqueTitle = (name: string) => `${name} ${crypto.randomUUID()}`;

async function importCsv(page: Page, csv: string, list?: string) {
  await page.getByLabel("CSV file").setInputFiles({
    name: "books.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  if (list) await page.getByLabel("List").selectOption(list);
  await page.getByRole("button", { name: "Import books" }).click();
}

const inList = (page: Page, list: string, title: string) =>
  page.getByRole("region", { name: list, exact: true }).getByText(title);

test("open the import page from the home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Import books" }).click();
  await expect(page).toHaveURL("/import");
  await expect(page.getByRole("heading", { name: "Import books" })).toBeVisible();
  await expect(page.getByLabel("List")).toHaveValue("want_to_read");
});

test("import books onto a list and see them on the home page", async ({ page }) => {
  const dune = uniqueTitle("Dune");
  const emma = uniqueTitle("Emma");

  await page.goto("/");
  // Visit the home page first so a stale copy of it could be reused.
  await page.getByRole("link", { name: "Import books" }).click();
  await importCsv(page, `Title,Author\n"${dune}",Frank Herbert\n${emma},\n`, "Reading");
  await expect(page.getByRole("status")).toHaveText("Imported 2 books.");
  await expect(page.getByLabel("List")).toHaveValue("reading");

  await page.getByRole("link", { name: "Back to your books" }).click();
  await expect(inList(page, "Reading", dune)).toBeVisible();
  await expect(inList(page, "Reading", emma)).toBeVisible();

  await page.goBack();
  await page.goBack();
  await expect(inList(page, "Reading", dune)).toBeVisible();
  await page.screenshot({ path: "test-results/import.png" });
});

test("skipped rows are reported by line", async ({ page }) => {
  const good = uniqueTitle("Good book");
  const owned = uniqueTitle("Owned book");

  await page.goto("/import");
  await importCsv(page, `title\n${owned}\n`);
  await expect(page.getByRole("status")).toHaveText("Imported 1 book.");

  await importCsv(page, `title,author\n${good},A. Writer\n,No Title\n${owned},\n`);
  const status = page.getByRole("status");
  await expect(status).toContainText("Imported 1 book.");
  await expect(status).toContainText("Skipped 2 rows:");
  await expect(status.getByRole("listitem")).toHaveText([
    "Line 3: no title",
    "Line 4: already on your lists",
  ]);

  await page.goto("/");
  await expect(inList(page, "Want to read", good)).toBeVisible();
  await expect(page.getByText(owned)).toHaveCount(1);
});

test("a file without a title column is rejected", async ({ page }) => {
  const title = uniqueTitle("Nameless");

  await page.goto("/import");
  await importCsv(page, `name,author\n${title},A. Writer\n`);
  // Not getByRole("alert"): Next.js's route announcer has that role too.
  await expect(
    page.getByText("The first line must be a header row with a title column."),
  ).toHaveRole("alert");

  await page.goto("/");
  await expect(page.getByText(title)).toHaveCount(0);
});
