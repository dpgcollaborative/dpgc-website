# DPG Collaborative website

Main website for the DPG Collaborative for Digital Public Services.

The source in `site/` produces two versions:

- `npm run build:current` builds the realistic two-page site to `dist/current`.
- `npm run build:proposal` adds the indicative Procurement and Partners pages at `dist/proposal`.
- `npm run build:all` assembles both versions locally, with the realistic site at `dist/site` and the proposal concept at `dist/site/proposal`.
- `npm run build:sites:proposal` packages the proposal variant for its private Sites preview.

Run `npm test` to build both versions and verify their page boundaries and local links.

The GitHub Pages workflow verifies both variants but publishes only `dist/current`. This keeps proposal-only content out of the live website.
