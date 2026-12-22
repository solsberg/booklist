import type { ComponentProps } from "react";
import { cn } from "cn";
import { READING_STATUSES, STATUS_LABELS } from "@/lib/reading-status";

/** A select for choosing a reading list. It starts on "Want to read". */
export function StatusSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    >
      {READING_STATUSES.map((status) => (
        <option key={status} value={status}>
          {STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  );
}
