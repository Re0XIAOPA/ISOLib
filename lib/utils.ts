import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function absoluteUrl(path: string): string {
  const base = "https://isolib.toolstd.cn";
  if (!path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}
