import { getTemplates } from "@/lib/templates";
import CopyButton from "./copy-button";

export default function Home() {
  const templates = getTemplates();

  return (
    <main>
      <h1>Beautiful GitHub</h1>
      {templates.map(({ slug, name, description, prompt }) => (
        <section key={slug} id={slug}>
          <h2>{name}</h2>
          <p>{description}</p>
          <CopyButton text={prompt} />
          <pre>{prompt}</pre>
        </section>
      ))}
    </main>
  );
}
