"use client";

import Image from "next/image";
import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { cx } from "@/lib/cx";
import { PHOTOS } from "@/lib/photos";
import type { CategoryId } from "@/types/business";

/**
 * Fills its positioned parent. If the file is missing or fails to load, a
 * category tile is shown instead of a broken image.
 */
export function Photo({ name, category, alt = "", sizes, eager, className }: {
  name: string; category: CategoryId; alt?: string; sizes: string; eager?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed || !PHOTOS.has(name)) {
    const Icon = CATEGORIES.find((c) => c.id === category)!.icon;
    return (
      <span className="absolute inset-0 grid place-items-center bg-accent-soft text-accent-deep">
        <Icon aria-hidden className="size-7" strokeWidth={1.5} />
      </span>
    );
  }
  return (
    <Image
      src={`/images/${name}.jpg`}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      className={cx("object-cover", className)}
    />
  );
}
