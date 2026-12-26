"use client";
import { useLinkStatus } from "next/link";

export function LinkSpinner() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      role="status"
      aria-label="Loading"
      className="ml-2 inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  ) : null;
}