![project](https://img.shields.io/badge/project-TMX%20Mercury-blue)

![Size](https://img.shields.io/github/repo-size/tjmelo/tmx-mercury) ![Version](https://img.shields.io/github/package-json/v/tjmelo/tmx-mercury) ![Release](https://img.shields.io/github/v/release/tjmelo/tmx-mercury) ![Last Commit](https://img.shields.io/github/last-commit/tjmelo/tmx-mercury/main)
![Passing](https://img.shields.io/github/actions/workflow/status/tjmelo/tmx-mercury/checkout-ci.yml)

# TMX Mercury

TMX Mercury is a polished front-end project designed to help users explore Brazilian states and their counties through a fast, intuitive interface. The experience combines search, navigation, and responsive design to make regional data easy to browse.

Live demo: [https://tjmelo.github.io/tmx-mercury/](https://tjmelo.github.io/tmx-mercury/)

## Table of contents

- [Overview](#overview)
- [Highlights](#highlights)
- [Tech stack](#tech-stack)
- [Module Federation contract](#module-federation-contract)
- [AI-assisted development process](#ai-assisted-development-process)
- [Interface preview](#interface-preview)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Contributing](#contributing)
- [License](#license)

## Overview

The project focuses on a simple but effective user journey:

- browse a list of Brazilian states
- search for a specific state quickly
- open the state to view its counties
- navigate through the interface without friction

This project was created as a portfolio-style showcase of modern frontend development, clean component structure, and a thoughtful user experience.

## Highlights

- Search for Brazilian states with a lightweight interaction model
- Explore counties by selecting a state card
- Responsive layout for desktop and mobile screens
- Smooth and accessible navigation experience
- Clean, maintainable component-based architecture

## Tech stack

The app is built with a modern React-based stack:

- React 18 + TypeScript
- React Router DOM for navigation
- Bootstrap and SCSS for styling
- Axios for API requests
- Jest and Testing Library for automated testing
- Webpack for build and bundling
- Docker support for containerized development

## Module Federation contract

This app is also a **Module Federation remote**, loaded at runtime by an external host. That host
depends on the contract below; changing it is a breaking change and needs its own major version.

| Contract | Value |
|---|---|
| Remote entry | `remoteEntry.js` next to the deployed app. GitHub Pages: `https://tjmelo.github.io/tmx-mercury/remoteEntry.js`. Docker/local: `http://localhost:3000/remoteEntry.js` |
| Container name | `TmxMercury` |
| Exposed module | `./TmxMercury` → `src/App.tsx` |
| Mount path | Standalone builds derive the router `basename` from the build-time `PUBLIC_URL` (GitHub Pages: `/tmx-mercury/`, local: `/`). A host should pass its own mount path through the optional `basename` prop on `./TmxMercury`. |
| Shared dependencies | `react` and `react-dom`, both `singleton: true` |
| Shared version requirement | `requiredVersion` is read from `package.json` (`dependencies.react` / `dependencies["react-dom"]`), currently `^18.2.0` |
| Host requirement | The host must provide **React 18 until v2**. |

The configuration lives in [`config/webpack.common.ts`](config/webpack.common.ts). Because React is
a singleton, host and remote must run the same React major version; a React 19 remote under a
React 18 host (or the reverse) duplicates or mismatches React at runtime.

Releases are tag-gated: merging to `main` does **not** publish a new `remoteEntry.js`; pushing a
`v*` tag does. See [`.github/DEPLOY_SETUP.md`](.github/DEPLOY_SETUP.md).

## AI-assisted development process

This project also reflects an AI-assisted workflow for modern software development:

- GitHub Copilot was used to accelerate component scaffolding and iteration
- AI support helped with TypeScript refinements, test suggestions, and code cleanup
- The development approach focused on readability, maintainability, and a portfolio-ready presentation

The goal was not just to build a functional app, but to create a clear example of how AI tools can support faster, more structured frontend development.

## Interface preview

A glimpse of the latest interface:

![State selection interface](public/TMXMercury.png)

![County exploration interface](public/TMXMercury2screen.png)

## Getting started

### Local development

```sh
git clone https://github.com/tjmelo/tmx-mercury.git
cd tmx-mercury
corepack enable
yarn install
yarn start
```

Then open: http://localhost:3000

### Docker development

```sh
git clone https://github.com/tjmelo/tmx-mercury.git
cd tmx-mercury
docker compose up -d
```

You can also pull the published image:

```sh
docker pull ghcr.io/tjmelo/tmx-mercury:latest
```

## Testing

Run the test suite with:

```sh
yarn test
```

## Contributing

Contributions are welcome. If you plan to make a significant change, feel free to open an issue first so the direction can be discussed clearly.

## License

MIT
