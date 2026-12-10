import { FORMAT_META } from "./project";
import { getStyle } from "./styles";
import { templateDuration, type Template } from "./templates";
import { MAX_DESCRIPTION, MAX_TITLE, TITLE_SUFFIX } from "./seo";

/** Search-friendly title and description for a template page. */
export function templateSeo(t: Template) {
  const format = FORMAT_META[t.format].label;
  const secs = templateDuration(t);
  const budget = MAX_TITLE - TITLE_SUFFIX.length;
  const options = [`${t.title}: AI ${t.genre.toLowerCase()} video template`, `${t.title}: AI video template`, `${t.title} template`, t.title];
  const description = `${t.tagline} A ${secs}-second ${format.toLowerCase()} template (${FORMAT_META[t.format].aspect}, ${getStyle(t.style).name} look). Remix it with your own idea in Kinora, free.`;
  const title = options.find((o) => o.length <= budget) ?? t.title;
  return { title, description: description.length <= MAX_DESCRIPTION ? description : `${description.slice(0, MAX_DESCRIPTION - 1).replace(/\s+\S*$/, "")}…` };
}
