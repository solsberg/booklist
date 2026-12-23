"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoryCheckboxes } from "@/components/category-checkboxes";
import { StatusSelect } from "@/components/status-select";
import { addBookAction } from "./actions";

type Props = {
  categories: { id: string; name: string }[];
  /** Ticked when the form starts, and again after each book is added. */
  defaultCategoryIds: string[];
};

export function AddBookForm({ categories, defaultCategoryIds }: Props) {
  const [state, action, pending] = useActionState(addBookAction, {});

  return (
    <form action={action} className="mt-8 rounded-xl border p-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
        <div className="grid gap-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            name="title"
            required
            defaultValue={state.title}
            aria-describedby={state.error ? "add-book-error" : undefined}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="author">Author (optional)</Label>
          <Input id="author" name="author" defaultValue={state.author} />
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
        <Button type="submit" disabled={pending}>
          Add book
        </Button>
      </div>
      {categories.length > 0 && (
        <CategoryCheckboxes
          // As for the select: remount so the boxes typed before an error stay ticked.
          key={state.categoryIds ? `typed:${state.categoryIds.join()}` : "default"}
          categories={categories}
          defaultCheckedIds={state.categoryIds ?? defaultCategoryIds}
          className="mt-4"
        />
      )}
      {state.error && (
        <p id="add-book-error" role="alert" className="mt-3 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
