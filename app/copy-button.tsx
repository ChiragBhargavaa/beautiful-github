"use client";

import { useState } from "react";

export default function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy prompt");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Couldn't copy, select the text instead");
    }
    setTimeout(() => setLabel("Copy prompt"), 2000);
  }

  return (
    <button type="button" onClick={copy} aria-live="polite">
      {label}
    </button>
  );
}
