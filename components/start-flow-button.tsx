"use client";

import type { MouseEvent } from "react";
import { WandSparkles } from "lucide-react";

export function StartFlowButton({
  children,
  label,
  className = "",
  href = "#flow",
}: {
  children?: React.ReactNode;
  label?: string;
  className?: string;
  href?: string;
}) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById("flow");
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
    requestAnimationFrame(() =>
      target.dispatchEvent(new CustomEvent("flow:scroll", { bubbles: true })),
    );
  };

  return (
    <a href={href} onClick={onClick} className={`btn-white ${className}`}>
      <span>{children ?? label}</span>
      <WandSparkles className="size-5" aria-hidden="true" />
    </a>
  );
}
