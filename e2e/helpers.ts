import type { Page } from "@playwright/test";

/** Finds a book by its title within one of the reading lists on the home page. */
export const inList = (page: Page, list: string, title: string) =>
  page.getByRole("region", { name: list, exact: true }).getByText(title);
