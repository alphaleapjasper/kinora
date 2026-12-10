import type { Metadata } from "next";

/** Brand suffix added by the root layout's title template. */
export const TITLE_SUFFIX = " · Kinora";
export const MAX_TITLE = 60;
export const MAX_DESCRIPTION = 160;

/**
 * Full metadata for a public page. Page-level `openGraph`/`twitter` objects replace the
 * root ones, so the card type and image are restated here every time.
 */
export function pageMeta({ title, description, path, image = "/opengraph-image", type = "website" }: { title: string; description: string; path: string; image?: string | null; type?: "website" | "article" }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // image: null keeps a segment's own opengraph-image file (Next adds it automatically).
    openGraph: { title, description, url: path, type, siteName: "Kinora", ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: title }] } : {}) },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) },
  };
}
