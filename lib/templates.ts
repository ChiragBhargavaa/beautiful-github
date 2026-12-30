import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Template = {
  slug: string;
  name: string;
  description: string;
  prompt: string;
  /** The template filled in for a made-up person, shown as the preview. */
  example: string;
};

const root = join(process.cwd(), "templates");

/**
 * Every folder in `templates/` is one template: template.json, prompt.md and example.md.
 * Reads are synchronous on purpose, so Next.js prerenders them into static HTML.
 */
export function getTemplates(): Template[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name: slug }) => {
      const { name, description } = JSON.parse(readFileSync(join(root, slug, "template.json"), "utf8"));
      const prompt = readFileSync(join(root, slug, "prompt.md"), "utf8");
      const example = readFileSync(join(root, slug, "example.md"), "utf8");
      return { slug, name, description, prompt, example };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
