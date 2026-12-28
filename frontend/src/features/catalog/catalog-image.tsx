"use client";

import Image from "next/image";
import { useState } from "react";

const fallback = "/catalog/part-placeholder.webp";

export function CatalogImage({
  source,
  alt = "",
  sizes,
}: {
  source: string | null;
  alt?: string;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);
  const local = source !== null && /^\/catalog\/[a-z0-9-]+\.webp$/.test(source);
  const src = local && !failed ? source : fallback;
  return (
    <Image
      alt={src === fallback ? (alt ? "Illustrative automotive part" : "") : alt}
      src={src}
      fill
      sizes={sizes}
      onError={() => setFailed(true)}
    />
  );
}
