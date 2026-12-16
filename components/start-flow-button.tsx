"use client";

import { useState } from "react";
import { ArrowDown } from "lucide-react";
import { smoothScrollTo } from "@/lib/utils";

/** 首页主按钮：滚到向导，但不往地址栏塞 #start 之类的空锚点 */
export function StartFlowButton({ label }: { label: string }) {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      className="btn-cta"
      data-pressed={pressed || undefined}
      onClick={() => {
        // 点一下先扩散一圈边框再消失，给个“按下去了”的反馈
        setPressed(true);
        window.setTimeout(() => setPressed(false), 460);
        const target = document.getElementById("flow");
        if (target) smoothScrollTo(target, "start");
      }}
    >
      {label}
      <ArrowDown className="size-5" strokeWidth={2.2} />
    </button>
  );
}
