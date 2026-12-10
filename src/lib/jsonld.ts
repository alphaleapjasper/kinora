/** Serialise JSON-LD for a <script> tag. `<` is escaped so content can't close the tag (XSS). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
