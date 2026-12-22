"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { READING_STATUSES, STATUS_LABELS } from "@/lib/reading-status";
import { addBookAction } from "./actions";

export function AddBookForm() {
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
          <select
            // React ignores a changed defaultValue on a select; a new key remounts it.
            key={state.status}
            id="status"
            name="status"
            defaultValue={state.status}
            className="h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {READING_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={pending}>
          Add book
        </Button>
      </div>
      {state.error && (
        <p id="add-book-error" role="alert" className="mt-3 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
