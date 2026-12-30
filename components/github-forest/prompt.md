Add a GitHub forest to my GitHub profile README.

## 1. Find my username

Use my GitHub username if you can tell which account I'm using. Otherwise, ask me.

## 2. Add the forest

Put this image in my profile README where it fits best, usually right after the intro. Replace `{username}` with my username:

```markdown
![{username}'s GitHub forest](https://beautiful-github.vercel.app/api/github-forest/{username})
```

It shows my last year as a small floating island with a tree for every day I contributed: busier days grow bigger trees, and my best day gets a gold star. The island goes through the seasons, from snow to spring blossom to autumn leaves. Below it are my total, best day and streaks, and the usual heatmap. It updates by itself about once an hour, so there's nothing to install, run, or schedule.

Options, added to the end of the link:

- `?theme=dark` or `?theme=light` locks the frame colors. Without it, the frame follows each viewer's light or dark mode.
- `?seasons=off` keeps it green all year, for example if I live where the seasons are the other way round.
- `?animate=on` makes the trees grow in, week by week, when the image loads. Viewers who've turned on reduced motion see it still.

Combine options with `&`, for example `?theme=dark&animate=on`. Ask me whether I want any of them, but don't add one I didn't ask for.

## 3. Publish it

- My profile README is `README.md` at the root of the public repository with exactly my username as its name (`username/username`). If I don't have one, offer to create it.
- Show me the change and wait for my OK before you commit or push anything. Don't change anything else in the README.
- If you can't access my GitHub account, give me the line to paste and tell me where it goes.
- The forest only counts what's public on my profile. If it looks emptier than I expect, tell me I can turn on "Include private contributions on my profile" in my GitHub profile settings.
