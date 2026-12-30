import type { NextRequest } from "next/server";
import { getContributions, USERNAME } from "@/components/github-forest/data";
import { renderForest, renderMessage, type Theme } from "@/components/github-forest/render";

/**
 * The GitHub forest as an SVG image, for READMEs:
 *   /api/github-forest/<username>?theme=dark|light&seasons=off&animate=on
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/github-forest/[username]">) {
  const username = (await ctx.params).username.replace(/\.svg$/i, "");
  const query = request.nextUrl.searchParams;
  const theme: Theme = query.get("theme") === "dark" ? "dark" : query.get("theme") === "light" ? "light" : "auto";
  const seasons = !["off", "false", "0"].includes(query.get("seasons") ?? "");
  const animate = ["on", "true", "1"].includes(query.get("animate") ?? "");

  if (!USERNAME.test(username)) {
    return svg(renderMessage("That's not a GitHub username", "Use letters, numbers and single hyphens, up to 39 characters.", theme), 400, 86_400);
  }

  try {
    const data = await getContributions(username);
    if (!data) return svg(renderMessage(`No GitHub user called @${username}`, "Check the spelling in the image link.", theme), 404, 3_600);
    return svg(renderForest(username, data, { theme, seasons, animate }), 200, 3_600);
  } catch (error) {
    console.error(`GitHub forest for ${username}:`, error);
    return svg(renderMessage("Couldn't load contributions right now", "GitHub didn't answer as expected. The forest will try again soon.", theme), 502, 300);
  }
}

function svg(body: string, status: number, seconds: number) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // Lets Vercel's CDN and GitHub's image proxy keep a copy for a while.
      "Cache-Control": `public, max-age=${seconds}, s-maxage=${seconds}, stale-while-revalidate=86400`,
    },
  });
}
