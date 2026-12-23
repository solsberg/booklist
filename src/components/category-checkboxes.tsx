import { cn } from "cn";

type Props = {
  categories: { id: string; name: string }[];
  defaultCheckedIds: string[];
  className?: string;
};

/** A checkbox per category, each submitted as a "categoryId" field. */
export function CategoryCheckboxes({ categories, defaultCheckedIds, className }: Props) {
  return (
    <fieldset className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <legend className="sr-only">Categories</legend>
      {categories.map((category) => (
        <label key={category.id} className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            name="categoryId"
            value={category.id}
            defaultChecked={defaultCheckedIds.includes(category.id)}
            className="size-4 accent-primary"
          />
          {category.name}
        </label>
      ))}
    </fieldset>
  );
}
