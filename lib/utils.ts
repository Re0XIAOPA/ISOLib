import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 复制文本：优先 Clipboard API，非安全上下文回退到 execCommand */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function absoluteUrl(path: string): string {
  const base = "https://isolib.toolstd.cn";
  if (!path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}

let scrollFrame = 0;

/** 自定义缓动滚动：比原生 smooth 更可控，连续点击时自动接管上一次动画 */
export function smoothScrollTo(
  el: HTMLElement | null,
  block: "center" | "start" = "center",
) {
  if (!el) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.scrollIntoView({ behavior: "auto", block });
    return;
  }

  const rect = el.getBoundingClientRect();
  const viewport = window.innerHeight;
  const raw =
    block === "center"
      ? window.scrollY + rect.top + rect.height / 2 - viewport / 2
      : window.scrollY + rect.top - 96;
  const target = Math.max(0, Math.min(raw, document.body.scrollHeight - viewport));
  const start = window.scrollY;
  const distance = target - start;

  if (Math.abs(distance) < 2) {
    window.scrollTo({ top: target, behavior: "instant" as unknown as ScrollBehavior });
    return;
  }

  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  const duration = Math.min(900, Math.max(420, Math.abs(distance) * 0.12));
  const startedAt = performance.now();
  const ease = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const tick = (now: number) => {
    const t = Math.min(1, (now - startedAt) / duration);
    window.scrollTo({ top: start + distance * ease(t), behavior: "instant" as unknown as ScrollBehavior });
    if (t < 1) scrollFrame = requestAnimationFrame(tick);
    else scrollFrame = 0;
  };
  scrollFrame = requestAnimationFrame(tick);
}

/** 取下载地址的主机名，用于展示 “Server: mirrors.tuna.tsinghua.edu.cn” */
export function urlHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0];
  }
}
