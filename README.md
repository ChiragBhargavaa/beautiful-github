# Beautiful GitHub

Let's make GitHub profiles cool.

A free and open source collection of templates for GitHub developers. Pick a template, copy its prompt, and customize it with your own coding agent.

> **Status:** just getting started. There's one template so far, the site has no design yet, and everything below marked "planned" isn't built.

## Templates

- **Basic** ([see it](templates/basic/example.md), [copy the prompt](templates/basic/prompt.md)): a short intro, your tools, a few projects, and how to reach you, in plain Markdown.

Each template is a folder in `templates/` with three files: `template.json` (its name and description), `prompt.md` (the prompt people copy), and `example.md` (the template filled in for a made-up person, shown as the preview). Add a folder and it shows up on the site.

## Components

Pieces you can add to any README, whether it came from a template or you wrote it yourself.

- **GitHub forest** ([copy the prompt](components/github-forest/prompt.md)): your last year as a little floating forest. Every day you contributed grows a tree, busier days grow bigger trees and small groves, and your best day gets a gold star. The island goes through the seasons, from snow to spring blossom to autumn leaves. Below it are your total, best day, streaks, and the classic heatmap. Add it with one line:

  ```markdown
  ![My GitHub forest](https://beautiful-github.vercel.app/api/github-forest/YOUR_USERNAME)
  ```

  Options: `?theme=dark` or `?theme=light` locks the frame colors (by default they follow the viewer's light or dark mode), `?seasons=off` keeps it green all year, and `?animate=on` makes the trees grow in when the image loads. It reads your public profile calendar, so it needs no token and updates about once an hour.

Each component is a folder in `components/` with `component.json` (its name, description, and image path), `prompt.md` (the prompt people copy), and the code that draws it. Its image is served from a route in `app/api/`.

## Community templates (planned)

- **Community tab:** anyone can submit a template, and anyone can like one.
- **100 likes rule:** a community template that goes over 100 likes gets merged into the main templates.

## Run it locally

You need Node.js 20.9 or later and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

## Contributing

Code contributions are open to everyone. Fork the repo, create a branch, and open a pull request. Before you do, check that these pass:

```bash
pnpm lint
pnpm build
```

For bigger changes, open an issue first so we can talk it through.

## License

[MIT](LICENSE)
