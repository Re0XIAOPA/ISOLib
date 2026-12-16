import type { Locale } from "@/lib/i18n";

const STAR =
  "0,-3 0.674,-0.927 2.853,-0.927 1.09,0.354 1.763,2.427 0,1.146 -1.763,2.427 -1.09,0.354 -2.853,-0.927 -0.674,-0.927";

/** 内联 SVG 国旗：不依赖系统 emoji 字体，Windows 上也不会显示成 CN / US 字母 */
export function FlagIcon({ locale, className = "size-4" }: { locale: Locale; className?: string }) {
  if (locale === "cn") {
    return (
      <svg
        viewBox="0 0 30 20"
        className={`shrink-0 overflow-hidden rounded-[2px] ${className}`}
        aria-hidden="true"
      >
        <rect width="30" height="20" fill="#de2910" />
        <polygon points={STAR} fill="#ffde00" transform="translate(5 5)" />
        <polygon points={STAR} fill="#ffde00" transform="translate(10 2) scale(0.333)" />
        <polygon points={STAR} fill="#ffde00" transform="translate(12 4) scale(0.333)" />
        <polygon points={STAR} fill="#ffde00" transform="translate(12 7) scale(0.333)" />
        <polygon points={STAR} fill="#ffde00" transform="translate(10 9) scale(0.333)" />
      </svg>
    );
  }

  const stripe = 20 / 13;
  return (
    <svg
      viewBox="0 0 30 20"
      className={`shrink-0 overflow-hidden rounded-[2px] ${className}`}
      aria-hidden="true"
    >
      <rect width="30" height="20" fill="#ffffff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} x="0" y={i * stripe} width="30" height={stripe} fill="#b22234" />
      ))}
      <rect x="0" y="0" width="12" height={stripe * 7} fill="#3c3b6e" />
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={2.6 + col * 3.4}
            cy={2 + row * 3.3}
            r="0.72"
            fill="#ffffff"
          />
        )),
      )}
    </svg>
  );
}