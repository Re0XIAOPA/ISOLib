import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#fbfbfd] px-6 text-center">
      <div>
        <p className="text-[0.9375rem] font-semibold tracking-[0.2em] text-ink-400">404</p>
        <h1 className="mt-3 text-[2rem] font-bold text-ink-900">这一页不存在 / Page not found</h1>
        <p className="mx-auto mt-3 max-w-[520px] text-[1rem] leading-7 text-ink-600">
          可能是版本已下架、链接已调整，或者地址拼错了。
          <br />
          The version may be retired, or the address is wrong.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="btn-cta">
            中文站
          </Link>
          <Link href="/en/" className="btn-outline">
            English site
          </Link>
        </div>
      </div>
    </div>
  );
}
