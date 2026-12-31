"use client";

import Image from "next/image";
import { useState } from "react";
import { categoryArt } from "@/lib/categories";
import { cx } from "@/lib/cx";

/**
 * Fills its positioned parent. If there is no photo or it fails to load, a
 * category tile is shown instead of a broken image.
 */
export function Photo({ src, category, alt = "", sizes, eager, className }: {
  src: string; category: string; alt?: string; sizes: string; eager?: boolean; className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState("");
  if (failedSrc === src || !src) {
    const Icon = categoryArt(category).icon;
    return (
      <span className="absolute inset-0 grid place-items-center bg-accent-soft text-accent-deep">
        <span className="arch grid aspect-[3/4] h-3/5 place-items-center bg-canvas pt-[12%]">
          <Icon aria-hidden className="h-auto w-2/5" strokeWidth={1.25} />
        </span>
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailedSrc(src)}
      className={cx("object-cover", className)}
    />
  );
}
