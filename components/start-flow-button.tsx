"use client";

import { ArrowDown } from "lucide-react";
import { smoothScrollTo } from "@/lib/utils";

/** 首页主按钮：滚到向导，但不往地址栏塞 #start 之类的空锚点 */
export function StartFlowButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="btn-cta"
      onClick={() => {
        const target = document.getElementById("flow");
        if (target) smoothScrollTo(target, "start");
      }}
    >
      {label}
      <ArrowDown className="size-5" strokeWidth={2.2} />
    </button>
  );
}
