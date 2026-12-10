import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { serializeJsonLd } from "@/lib/jsonld";
import { MAX_DESCRIPTION, MAX_TITLE, TITLE_SUFFIX, pageMeta } from "@/lib/seo";
import { FAQ, PLANS, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { templateSeo } from "@/lib/template-seo";
import { TEMPLATES } from "@/lib/templates";

describe("technical SEO (FR-WEB)", () => {
  it("lists the landing page, the gallery and every template in the sitemap", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toContain("/");
    expect(urls).toContain("/templates");
    for (const t of TEMPLATES) expect(urls).toContain(`/templates/${t.id}`);
  });

  it("lets crawlers in, keeps them out of the API and private studios, and points at the sitemap", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.allow).toBe("/");
    expect(rule.disallow).toEqual(expect.arrayContaining(["/api/", "/studio/"]));
    expect(String(r.sitemap)).toMatch(/\/sitemap\.xml$/);
  });

  it("escapes < in JSON-LD so content can't close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });

  it("keeps every template title and description within search-result limits", () => {
    for (const t of TEMPLATES) {
      const { title, description } = templateSeo(t);
      expect((title + TITLE_SUFFIX).length, t.id).toBeLessThanOrEqual(MAX_TITLE);
      expect(description.length, t.id).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
    expect(SITE_TITLE.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });

  it("gives every public page a canonical URL and a large social card", () => {
    const m = pageMeta({ title: "T", description: "D", path: "/x" });
    expect(m.alternates?.canonical).toBe("/x");
    expect((m.twitter as { card?: string }).card).toBe("summary_large_image");
    expect(m.openGraph?.images).toBeDefined();
    const keep = pageMeta({ title: "T", description: "D", path: "/x", image: null });
    expect(keep.openGraph?.images).toBeUndefined();
  });

  it("has FAQ answers and plan prices for structured data", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(6);
    for (const f of FAQ) expect(f.a.length).toBeGreaterThan(40);
    expect(PLANS.some((p) => p.id === "self-host" && p.monthly === 0)).toBe(true);
  });
});
