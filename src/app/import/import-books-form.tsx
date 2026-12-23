"use client";

import { useActionState } from "react";
import { StatusSelect } from "@/components/status-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { importBooksAction } from "../actions";

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

type Props = {
  categories: { id: string; name: string }[];
  /** The category to start on, or "" for none. */
  defaultCategoryId: string;
};

export function ImportBooksForm({ categories, defaultCategoryId }: Props) {
  const [state, action, pending] = useActionState(importBooksAction, {});
  const categoryId = state.categoryId ?? defaultCategoryId;

  return (
    <>
      <form action={action} className="mt-8 rounded-xl border p-4">
        <div
          className={
            categories.length > 0
              ? "grid gap-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end"
              : "grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"
          }
        >
          <div className="grid gap-2">
            <Label htmlFor="file">CSV file</Label>
            <Input
              id="file"
              name="file"
              type="file"
              accept=".csv,text/csv"
              required
              aria-describedby="file-hint"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="status">List</Label>
            <StatusSelect
              // React ignores a changed defaultValue on a select; a new key remounts it.
              key={state.status}
              id="status"
              name="status"
              defaultValue={state.status}
            />
          </div>
          {categories.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="categoryId">Category</Label>
              <select
                key={categoryId}
                id="categoryId"
                name="categoryId"
                defaultValue={categoryId}
                className="h-8 max-w-48 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Importing…" : "Import books"}
          </Button>
        </div>
        <p id="file-hint" className="mt-3 text-sm text-muted-foreground">
          Needs a header row with a title column; author is optional.
        </p>
      </form>

      {state.error && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.imported !== undefined && (
        <div role="status" className="mt-6">
          <p className="font-medium">
            Imported {count(state.imported, "book")}
            {state.categoryName && ` into ${state.categoryName}`}.
          </p>
          {state.skipped && state.skipped.length > 0 && (
            <>
              <p className="mt-3 text-sm">Skipped {count(state.skipped.length, "row")}:</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
                {state.skipped.map(({ line, reason }) => (
                  <li key={line}>
                    Line {line}: {reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}
