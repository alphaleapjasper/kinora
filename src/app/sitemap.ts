import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { TEMPLATES } from "@/lib/templates";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/templates`, changeFrequency: "weekly", priority: 0.9 },
    ...TEMPLATES.map((t) => ({ url: `${SITE_URL}/templates/${t.id}`, changeFrequency: "monthly" as const, priority: t.featured ? 0.8 : 0.7 })),
  ];
}
