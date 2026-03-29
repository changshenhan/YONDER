import Image from "next/image";
import type { ReactNode } from "react";

/** 内页标题下的横版配图（与苏富比栏目首图一致） */
export function EditorialBannerImage({ src }: { src: string }) {
  return (
    <div className="relative w-full overflow-hidden bg-line [aspect-ratio:1024/438]">
      <Image
        src={src}
        alt=""
        width={1024}
        height={438}
        className="h-full w-full object-cover object-center"
        sizes="(max-width: 768px) 100vw, min(1200px, 96vw)"
      />
    </div>
  );
}

type Align = "center" | "left";

export function EditorialPageHeader({
  eyebrow,
  title,
  intro,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  align?: Align;
}) {
  const alignCls = align === "center" ? "text-center" : "text-left";
  return (
    <header className={alignCls}>
      <p className="font-mono text-[10px] uppercase tracking-[0.42em] text-stone">
        {eyebrow}
      </p>
      <h1 className="mt-5 font-display text-[clamp(1.875rem,3.6vw,2.875rem)] font-normal leading-[1.15] tracking-tight text-ink">
        {title}
      </h1>
      {intro ? (
        <p
          className={`mt-6 max-w-2xl text-base leading-[1.75] text-stone sm:text-[17px] sm:leading-[1.8] ${
            align === "center" ? "mx-auto" : ""
          }`}
        >
          {intro}
        </p>
      ) : null}
    </header>
  );
}

/**
 * 苏富比式内页：顶区浅底分隔 + 正文区留白（与首页机构感一致）
 */
export function EditorialPageLayout({
  header,
  banner,
  children,
  maxWidth = "6xl",
}: {
  header: ReactNode;
  /** 标题区下方、正文上方的全宽横图（可选） */
  banner?: ReactNode;
  children: ReactNode;
  maxWidth?: "6xl" | "3xl" | "2xl";
}) {
  const max =
    maxWidth === "3xl"
      ? "max-w-3xl"
      : maxWidth === "2xl"
        ? "max-w-2xl"
        : "max-w-6xl";
  return (
    <article className="flex flex-1 flex-col">
      <div className="border-b border-line bg-surface">
        <div className={`mx-auto ${max} px-5 py-14 sm:px-8 sm:py-16 lg:py-20`}>
          {header}
        </div>
      </div>
      {banner ? (
        <div className="border-b border-line bg-paper">
          <div className={`mx-auto ${max}`}>{banner}</div>
        </div>
      ) : null}
      <div
        className={`mx-auto w-full ${max} flex-1 px-5 py-12 sm:px-8 sm:py-14 lg:py-16`}
      >
        {children}
      </div>
    </article>
  );
}
