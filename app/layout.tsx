import type { Metadata } from "next";
import "github-markdown-css/github-markdown.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Beautiful GitHub",
  description: "Free, open source templates for making your GitHub profile cool.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
