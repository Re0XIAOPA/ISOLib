import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-amethyst-500 px-6 text-center text-white">
      <div>
        <p className="text-[0.875rem] font-semibold tracking-[0.2em] text-white/70">404</p>
        <h1 className="mt-3 text-[2rem] font-bold">这一页不存在 / Page not found</h1>
        <p className="mx-auto mt-3 max-w-[440px] text-[0.9375rem] leading-7 text-white/80">
          可能是版本已下架、链接已调整，或者地址拼错了。
          <br />
          The version may be retired, or the address is wrong.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="/cn/" className="btn-white">
            中文站
          </Link>
          <Link href="/en/" className="btn-white">
            English site
          </Link>
        </div>
      </div>
    </div>
  );
}
