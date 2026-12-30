"use client";

import { useState } from "react";

/** Draws the component for any username, plus the line to paste into a README. */
export default function ComponentPreview({ name, image, siteUrl, username }: { name: string; image: string; siteUrl: string; username: string }) {
  const [draft, setDraft] = useState(username);
  const [shown, setShown] = useState(username);
  const path = image.replace("{username}", encodeURIComponent(shown));

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const next = draft.trim().replace(/^@/, "");
          if (next) setShown(next);
        }}
      >
        <label>
          Try it with a GitHub username{" "}
          <input value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} autoCapitalize="off" />
        </label>{" "}
        <button type="submit">Show</button>
      </form>
      {/* A plain img: the SVG comes from this site's own API and is already the right size. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="component-image" src={path} alt={`${name} for @${shown}`} width={900} />
      <p>Paste this into a README:</p>
      <pre>{`![${shown}'s GitHub contributions](${siteUrl}${path})`}</pre>
    </div>
  );
}
