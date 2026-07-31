# DPG Collaborative website

Main website for the DPG Collaborative for Digital Public Services.

The source in `site/` produces two versions:

- `npm run build:current` builds the realistic two-page site to `dist/current`.
- `npm run build:proposal` adds the indicative Case Studies, Delivery guide and Implementation partners pages at `dist/proposal`.
- `npm run build:all` assembles both versions locally, with the realistic site at `dist/site` and the proposal concept at `dist/site/proposal`.
- `npm run build:sites` packages the realistic site with the proposal at `/proposal/` for Sites.

Run `npm test` to build both versions and verify their page boundaries and local links.

The GitHub Pages workflow publishes `dist/site`, with the realistic site at the root and the unindexed proposal concept under `/proposal/`.
