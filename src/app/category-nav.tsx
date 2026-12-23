import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import type { ListedCategory } from "@/db/categories";

type Props = {
  categories: ListedCategory[];
  /** "all", "none", or the id of the selected category. */
  selected: string;
  totalCount: number;
  uncategorizedCount: number;
};

/** Links that switch the home page between all books, a category, or none. */
export function CategoryNav({ categories, selected, totalCount, uncategorizedCount }: Props) {
  const choices = [
    { key: "all", href: "/", label: "All books", count: totalCount },
    ...categories.map((category) => ({
      key: category.id,
      href: `/?category=${encodeURIComponent(category.id)}`,
      label: category.name,
      count: category.bookCount,
    })),
    { key: "none", href: "/?category=none", label: "No category", count: uncategorizedCount },
  ];

  return (
    <nav aria-label="Categories" className="mt-8 flex flex-wrap items-center gap-2">
      {choices.map((choice) => {
        const current = choice.key === selected;
        return (
          <Link
            key={choice.key}
            href={choice.href}
            aria-current={current ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: current ? "default" : "outline", size: "sm" }),
              "max-w-full",
            )}
          >
            <span className="truncate">{choice.label}</span>
            <span className={cn("tabular-nums", current ? "opacity-80" : "text-muted-foreground")}>
              {choice.count}
            </span>
          </Link>
        );
      })}
      <Link
        href="/categories"
        className="ml-auto text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Manage categories
      </Link>
    </nav>
  );
}
