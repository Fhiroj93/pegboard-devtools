# Pegboard

Paste anything. Pegboard sees what it is and hands you the right tool: 31 free developer tools that hang on one big board, all running in your browser.

**Live: [pegboard-devtools.vercel.app](https://pegboard-devtools.vercel.app)**

| Light | Dark |
| --- | --- |
| ![The orange board in light mode](docs/light.png) | ![The charcoal board in dark mode](docs/dark.png) |

## What it does

- **Finds the tool for you.** Paste a token, some JSON, a cron line, a colour or a table. The tools that fit lift off the board and come to the front.
- **Passes results on.** Decode Base64, open the JSON that was inside, turn it into TypeScript. No copy and paste between tabs.
- **Keeps your content to itself.** Nothing you paste leaves the tab. There is no server code, no account and no tracking, and the pages ask no other website for anything.

| | |
| --- | --- |
| Format | JSON, XML, SQL, HTML and CSS, Markdown |
| Convert | JSON to types (TypeScript, Zod, Python, Go, JSON Schema), JSON and YAML, JSON and CSV, JSON and XML, JSON and TOML, cURL to code, number bases, picture to data URI, SVG to React |
| Encode | Base64, URL, HTML entities, JWT |
| Make | UUID and other ids, password, hash, QR code, mock data |
| Time | timestamp, cron |
| Text | compare, regex, case and slug, line tools |
| Design and network | colour with contrast, chmod |

Empty outlines on the board are tools that nobody has built yet. See the [roadmap](ROADMAP.md).

## Run it

You need Node.js 22 or newer and pnpm.

```bash
git clone https://github.com/Fhiroj93/pegboard-devtools.git
cd pegboard-devtools
pnpm install
pnpm dev
```

Open http://localhost:3000. There are no keys and no settings.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Fhiroj93/pegboard-devtools)

## Add a tool in three steps

1. Write the logic in `src/lib/tools/<id>/logic.ts` as plain functions, and a test for it in `tests/`.
2. Write the page in `src/lib/tools/<id>/view.tsx` with the parts from `src/components/bench`, and add it to `src/lib/tools/views.tsx`.
3. Fill in its entry in `src/lib/tools/registry.ts`. If its outline is already on the board, remove `planned: true` there. If it is new, add its letters to `scripts/cut-list.mjs` and run `pnpm cut`.

The board, the search, the sitemap and the link preview pick it up by themselves. To have it recognised on paste, add a rule to `src/lib/detect/rules.ts`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/lib/tools` | One folder per tool: its logic and its page |
| `src/lib/detect` | Decides what was pasted |
| `src/lib/motion` | The physics of plates, cord and keys |
| `src/lib/board` | Letterforms, their places and the layout for three screen sizes |
| `src/components/bench` | Trays, keys, editors and tables that all tools share |
| `src/components/board` | The board and the paste line |
| `scripts` | Cuts the letterforms from a font and works out slots and weight |
| `tests`, `e2e` | Unit tests (Vitest) and browser tests (Playwright) |

`pnpm check` runs the linter, the types, the tests and a build. `pnpm e2e` runs the browser tests.

## Good first contributions

- Build one of the empty outlines. Lorem ipsum, date difference and HTTP status codes are the easiest.
- Add a kind of content to the paste line, with a sample in `tests/detect.test.ts`.
- Write short notes for a tool in `src/lib/tools/notes.ts`.

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Questions are welcome in the [issues](https://github.com/Fhiroj93/pegboard-devtools/issues).

## Thanks

Letterforms are cut from [Big Shoulders](https://github.com/xotypeco/big_shoulders) (SIL Open Font License). Passphrases use the [EFF short word list](https://www.eff.org/dice) (CC BY 3.0 US).

## Licence

[MIT](LICENSE). Made by [Fhiroj Shaik](https://github.com/Fhiroj93), who teaches beginners at [Learn with Fhiroj](https://learn-with-fhiroj-courses.netlify.app/).
