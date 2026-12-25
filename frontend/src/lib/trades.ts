import type { WorkCategory, WorkerAccount } from "@/lib/api";

/** All kinds of work, the worker's own ones first. */
export function ownKindsFirst({ categories, skillIds }: WorkerAccount): WorkCategory[] {
  const own = ({ id }: WorkCategory) => skillIds.includes(id);
  return [...categories.filter(own), ...categories.filter((category) => !own(category))];
}
