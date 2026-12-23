// Used in the browser too, so keep database imports out of this file.

/** The longest category name a user can enter. */
export const MAX_CATEGORY_NAME_LENGTH = 50;

/** Compares category names ignoring case and outer spaces. */
export function categoryKey(name: string) {
  return name.trim().toLowerCase();
}

/** Returns what is wrong with a trimmed category name, or null if it is fine. */
export function checkCategoryName(name: string): string | null {
  if (!name) return "Enter a name.";
  if (name.length > MAX_CATEGORY_NAME_LENGTH) {
    return `Keep the name under ${MAX_CATEGORY_NAME_LENGTH} characters.`;
  }
  return null;
}
