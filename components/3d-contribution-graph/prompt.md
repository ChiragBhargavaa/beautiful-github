Add a 3D contribution graph to my GitHub profile README.

## 1. Find my username

Use my GitHub username if you can tell which account I'm using. Otherwise, ask me.

## 2. Add the graph

Put this image in my profile README where it fits best, usually right after the intro. Replace `{username}` with my username:

```markdown
![{username}'s GitHub contributions](https://beautiful-github.vercel.app/api/3d-contribution-graph/{username})
```

It shows my last year of contributions as a 3D skyline, my total, best day and streaks, and the usual heatmap. It updates by itself about once an hour, so there's nothing to install, run, or schedule.

Options, added to the end of the link:

- `?theme=dark` or `?theme=light` locks the colors. Without it, the graph follows each viewer's light or dark mode.
- `?scale=log` keeps quiet days visible when a few very busy days make everything else look flat. Combine options with `&`, for example `?theme=dark&scale=log`.

Ask me whether I want either option, but don't add one I didn't ask for.

## 3. Publish it

- My profile README is `README.md` at the root of the public repository with exactly my username as its name (`username/username`). If I don't have one, offer to create it.
- Show me the change and wait for my OK before you commit or push anything. Don't change anything else in the README.
- If you can't access my GitHub account, give me the line to paste and tell me where it goes.
- The graph only counts what's public on my profile. If it looks emptier than I expect, tell me I can turn on "Include private contributions on my profile" in my GitHub profile settings.
