import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Template = {
  slug: string;
  name: string;
  description: string;
  prompt: string;
};

const root = join(process.cwd(), "templates");

/**
 * Every folder in `templates/` is one template: template.json plus prompt.md.
 * Reads are synchronous on purpose, so Next.js prerenders them into static HTML.
 */
export function getTemplates(): Template[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name: slug }) => {
      const { name, description } = JSON.parse(readFileSync(join(root, slug, "template.json"), "utf8"));
      const prompt = readFileSync(join(root, slug, "prompt.md"), "utf8");
      return { slug, name, description, prompt };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
