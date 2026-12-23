"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_CATEGORY_NAME_LENGTH } from "@/lib/category-fields";
import { createCategoryAction } from "../actions";

export function NewCategoryForm() {
  const [state, action, pending] = useActionState(createCategoryAction, {});

  return (
    <form action={action} className="mt-8 rounded-xl border p-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-2">
          <Label htmlFor="new-category">New category</Label>
          <Input
            id="new-category"
            name="name"
            required
            maxLength={MAX_CATEGORY_NAME_LENGTH}
            defaultValue={state.name}
            aria-describedby={state.error ? "new-category-error" : undefined}
          />
        </div>
        <Button type="submit" disabled={pending}>
          Add category
        </Button>
      </div>
      {state.error && (
        <p id="new-category-error" role="alert" className="mt-3 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
