import { LibraryQuotaError } from "../library/types";
import { text } from "../text";

export type PartStatus = "done" | "failed" | "unknown" | "pending";

export interface ApplyStop {
  reason: "quota" | "unknown" | "error";
  message: string;
  retryAt?: number | null;
}

export function unanswered(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!(error instanceof Error)) return false;
  return /failed to fetch|network|load failed/i.test(error.message);
}

export function stopFrom(error: unknown): ApplyStop | null {
  if (error instanceof LibraryQuotaError) {
    return { reason: "quota", message: error.message, retryAt: error.retryAt };
  }
  if (unanswered(error)) {
    return { reason: "unknown", message: text.result.unanswered };
  }
  return null;
}

export function writeBatches(trackIds: readonly string[], size = 100): string[][] {
  const batches: string[][] = [];
  for (let index = 0; index < trackIds.length; index += size) batches.push(trackIds.slice(index, index + size));
  return batches;
}

export function unfinishedParts(parts: ReadonlyArray<{ status: PartStatus }> | undefined, failedCount: number): boolean {
  if (parts && parts.length > 0) return parts.some((part) => part.status !== "done");
  return failedCount > 0;
}

export function finishedCount(parts: ReadonlyArray<{ status: PartStatus }> | undefined): { done: number; total: number } | null {
  if (!parts || parts.length === 0) return null;
  return { done: parts.filter((part) => part.status === "done").length, total: parts.length };
}
