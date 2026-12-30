import Markdown from "react-markdown";
import { getTemplates } from "@/lib/templates";
import CopyButton from "./copy-button";

export default function Home() {
  const templates = getTemplates();

  return (
    <main>
      <h1>Beautiful GitHub</h1>
      {templates.map(({ slug, name, description, prompt, example }) => (
        <section key={slug} id={slug}>
          <h2>{name}</h2>
          <p>{description}</p>
          <CopyButton text={prompt} />
          <article className="readme markdown-body" aria-label={`${name} template preview`}>
            <Markdown>{example}</Markdown>
          </article>
          <details>
            <summary>Show the prompt</summary>
            <pre>{prompt}</pre>
          </details>
        </section>
      ))}
    </main>
  );
}
