import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "an aquarium", "a café", "a university". */
export function withArticle(phrase: string) {
  const word = phrase.trim();
  const head = word.toLowerCase();
  const article = head.startsWith("uni") || !/^[aeiou]/i.test(head) ? "a" : "an";
  return `${article} ${word}`;
}
