import Markdown from "react-markdown";
import { getComponents, getTemplates, SITE_URL } from "@/lib/content";
import ComponentPreview from "./component-preview";
import CopyButton from "./copy-button";

export default function Home() {
  const templates = getTemplates();
  const components = getComponents();

  return (
    <main>
      <h1>Beautiful GitHub</h1>

      <h2>Templates</h2>
      <p>A whole profile README, ready to go.</p>
      {templates.map(({ slug, name, description, prompt, example }) => (
        <section key={slug} id={slug}>
          <h3>{name}</h3>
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

      <h2>Components</h2>
      <p>Pieces you can add to any README, whether it came from a template or you wrote it yourself.</p>
      {components.map(({ slug, name, description, prompt, image }) => (
        <section key={slug} id={slug}>
          <h3>{name}</h3>
          <p>{description}</p>
          <CopyButton text={prompt} />
          <ComponentPreview name={name} image={image} siteUrl={SITE_URL} username="ChiragBhargavaa" />
          <details>
            <summary>Show the prompt</summary>
            <pre>{prompt}</pre>
          </details>
        </section>
      ))}
    </main>
  );
}
