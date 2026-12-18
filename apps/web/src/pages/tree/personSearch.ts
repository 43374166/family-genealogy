import type { PersonSummary } from '@/types/api';

/** Match the fields shown in the tree search dropdown. */
export function personMatchesSearch(person: PersonSummary, keyword: string): boolean {
  const lower = keyword.trim().toLowerCase();
  if (!lower) return true;
  return [person.fullName, person.courtesyName, person.alias]
    .filter(Boolean)
    .some((value) => value!.toLowerCase().includes(lower));
}
