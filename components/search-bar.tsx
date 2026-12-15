"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchBar({
  defaultValue = "",
  placeholder = "搜索系统、版本、文件名，例如 Windows 11 或 ubuntu-24.04",
  large = false,
  className,
}: {
  defaultValue?: string;
  placeholder?: string;
  large?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    router.push(q ? `/search/?q=${encodeURIComponent(q)}` : "/search/");
  }

  return (
    <form onSubmit={submit} className={cn("w-full", className)} role="search">
      <div
        className={cn(
          "group flex items-center gap-2 rounded-2xl border border-zinc-200/90 bg-white/90 p-1.5 pl-4 shadow-[0_1px_2px_rgb(16_16_32/0.05),0_12px_32px_-24px_rgb(16_16_32/0.35)] backdrop-blur transition-all focus-within:border-brand-400 focus-within:shadow-[0_0_0_4px_rgb(108_99_245/0.12),0_16px_40px_-24px_rgb(90_72_232/0.4)] dark:border-white/10 dark:bg-white/[0.05] dark:focus-within:border-brand-400/50",
          large ? "h-14 sm:h-16 sm:p-2 sm:pl-5" : "h-11",
        )}
      >
        <Search
          className={cn(
            "shrink-0 text-zinc-400 transition-colors group-focus-within:text-brand-500",
            large ? "size-5" : "size-4",
          )}
        />
        <input
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          aria-label="搜索镜像"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-zinc-800 placeholder:text-zinc-400 focus:outline-none dark:text-white dark:placeholder:text-zinc-500",
            large ? "text-[15px]" : "text-[13.5px]",
          )}
        />
        <button
          type="submit"
          className={cn(
            "shrink-0 rounded-xl bg-brand-600 font-medium text-white transition-colors hover:bg-brand-500 active:scale-[0.98]",
            large ? "h-10 px-4 text-[13.5px] sm:h-12 sm:px-6 sm:text-[15px]" : "h-8 px-3 text-[12.5px]",
          )}
        >
          搜索
        </button>
      </div>
    </form>
  );
}
