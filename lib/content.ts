import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const SITE_URL = "https://beautiful-github.vercel.app";

/** A whole profile README: copy the prompt and an agent fills it in. */
export type Template = {
  slug: string;
  name: string;
  description: string;
  prompt: string;
  /** The template filled in for a made-up person, shown as the preview. */
  example: string;
};

/** One piece to add to any README, such as a graph. */
export type Component = {
  slug: string;
  name: string;
  description: string;
  prompt: string;
  /** The image's path on this site, with `{username}` where the username goes. */
  image: string;
};

// Reads are synchronous on purpose, so Next.js prerenders them into static HTML.

/** Every folder in `templates/`: template.json, prompt.md and example.md. */
export function getTemplates(): Template[] {
  return folders("templates").map((slug) => {
    const { name, description } = json("templates", slug, "template.json");
    return { slug, name, description, prompt: text("templates", slug, "prompt.md"), example: text("templates", slug, "example.md") };
  });
}

/** Every folder in `components/`: component.json and prompt.md, plus the code that draws it. */
export function getComponents(): Component[] {
  return folders("components").map((slug) => {
    const { name, description, image } = json("components", slug, "component.json");
    return { slug, name, description, image, prompt: text("components", slug, "prompt.md") };
  });
}

function folders(dir: string) {
  return readdirSync(join(process.cwd(), dir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

const text = (...path: string[]) => readFileSync(join(process.cwd(), ...path), "utf8");
const json = (...path: string[]) => JSON.parse(text(...path));
