<picture><source media="(max-width: 700px) and (prefers-color-scheme: dark)" srcset=".github/header-narrow-dark.svg"><source media="(max-width: 700px)" srcset=".github/header-narrow-light.svg"><source media="(prefers-color-scheme: dark)" srcset=".github/header-wide-dark.svg"><img src=".github/header-wide-light.svg" width="100%" alt="ALL-IN SPACE. The space economy on one screen, every figure with its source."></picture>

**[Open allinspace.xyz](https://allinspace.xyz)**

![The ALL-IN SPACE globe](.github/assets/explore.jpg)

ALL-IN SPACE brings data about the space sector together on an interactive globe. For each country it shows the space programme, budget, space laws, companies and satellites in orbit.

You can also select any object in orbit and follow its path live. It covers more than 200 countries and 1,088 companies.

Every figure shows its source, the date it refers to and how reliable it is. Where there is no reliable data, the field is left empty.

## Built with

Next.js, React, TypeScript and Tailwind, with Firebase for accounts and data. The maps and orbits use Leaflet, react-globe.gl and satellite.js. Data comes from NASA, CelesTrak, Launch Library 2, NOAA, the World Bank and Copernicus. The Ask assistant uses DeepSeek and Gemini.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. The keys it needs are listed in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).

## How it was made

ALL-IN SPACE grew out of ROADMAP and I lead it. I chose the sources, decided how each figure shows its source and reliability, and designed the interface. The code was written by AI coding agents working from my instructions. I reviewed what they produced, set the checks it has to pass and tested it before publishing.

This repository is a public snapshot. Development happens in a private repository, so the history here starts at the published version.

## Licence

No licence yet, so all rights are reserved. The data keeps the licence of each source, shown next to every figure.

Made by [Michael Cebral](https://mcebral.com) in Lugo, Galicia.
