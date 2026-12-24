# Contributing to Pegboard

Thank you for helping. First pull requests are welcome here, and so are questions.

## Before you start

- For a bug, open an issue with the steps to see it.
- For a new feature, open an issue first so nobody builds something that is already in progress.
- For a typo or a small fix, go straight to a pull request.

## Build one of the empty outlines

Did you come here from an outline on the board? Good. Its place, its name and its letters are already there. Only the tool is missing.

1. Open an issue with the name of the tool, so that nobody else starts on it. The [roadmap](ROADMAP.md) says what each one should do.
2. Write the logic in `src/lib/tools/<id>/logic.ts` as plain functions, and a test for it in `tests/`.
3. Write the page in `src/lib/tools/<id>/view.tsx`. Look at `src/lib/tools/number-bases` for a small example. The trays, keys and fields come from `src/components/bench`.
4. Add the page to `src/lib/tools/views.tsx`, and remove `planned: true` from its entry in `src/lib/tools/registry.ts`. Now its plate hangs on the board.

For a tool that has no outline yet, also add its letters to `scripts/cut-list.mjs` and run `pnpm cut`.

A good tool is more than a box and a button: it says exactly where something is wrong, copes with strange input, and works with the keyboard.

## Set up

You need [Node.js 22 or newer](https://nodejs.org) and [pnpm](https://pnpm.io/installation).

```bash
git clone https://github.com/Fhiroj93/pegboard-devtools.git
cd pegboard-devtools
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Before you send a pull request

```bash
pnpm check
```

This runs the linter, the type checker, the tests and a production build. GitHub runs the same checks on your pull request.

For changes people can see, please also:

- check the page in light and dark mode, and at phone width (360px)
- use it with the keyboard only
- add before and after screenshots to the pull request

## Rules that keep this project trustworthy

- What people paste stays in their tab. No request may carry it, and nothing may save it.
- No accounts, no tracking, no ads.
- Say what the code does in plain words, in the interface and in comments.
- Add a test when you fix a bug or add logic.

By contributing you agree that your work is released under the [MIT License](LICENSE).
