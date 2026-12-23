"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_CATEGORY_NAME_LENGTH } from "@/lib/category-fields";
import { renameCategoryAction } from "../actions";

export function RenameCategoryForm({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(renameCategoryAction.bind(null, id), {});
  const errorId = `rename-${id}-error`;

  return (
    <form action={action} className="min-w-0 flex-1">
      <div className="flex gap-2">
        <Input
          name="name"
          required
          maxLength={MAX_CATEGORY_NAME_LENGTH}
          defaultValue={state.name ?? name}
          aria-label={`Name of ${name}`}
          aria-describedby={state.error ? errorId : undefined}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          Rename
        </Button>
      </div>
      {state.error && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
