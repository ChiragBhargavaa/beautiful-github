import type { NextRequest } from "next/server";
import { getContributions, USERNAME } from "@/components/contribution-graph/data";
import { renderGraph, renderMessage, type Scale, type Theme } from "@/components/contribution-graph/render";

/**
 * The contribution graph as an SVG image, for READMEs:
 *   /api/contribution-graph/<username>?theme=dark|light&scale=log
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/contribution-graph/[username]">) {
  const username = (await ctx.params).username.replace(/\.svg$/i, "");
  const query = request.nextUrl.searchParams;
  const theme: Theme = query.get("theme") === "dark" ? "dark" : query.get("theme") === "light" ? "light" : "auto";
  const scale: Scale = query.get("scale") === "log" ? "log" : "linear";

  if (!USERNAME.test(username)) {
    return svg(renderMessage("That's not a GitHub username", "Use letters, numbers and single hyphens, up to 39 characters.", theme), 400, 86_400);
  }

  try {
    const data = await getContributions(username);
    if (!data) return svg(renderMessage(`No GitHub user called @${username}`, "Check the spelling in the image link.", theme), 404, 3_600);
    return svg(renderGraph(username, data, { theme, scale }), 200, 3_600);
  } catch (error) {
    console.error(`contribution graph for ${username}:`, error);
    return svg(renderMessage("Couldn't load contributions right now", "GitHub didn't answer as expected. The graph will try again soon.", theme), 502, 300);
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
