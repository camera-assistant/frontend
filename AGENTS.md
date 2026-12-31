# Instructions for coding agents

Read this before you change anything in this repository.

## What this repository is

The web interface of Camera Assistant (a working title), a local recorder for the cameras in a home: the cameras, the recordings, the settings and the health of the server. It is written in TypeScript with Lit, talks to the [server](https://github.com/camera-assistant/camera-assistant) over its WebSocket API, and also runs inside Home Assistant, through its ingress.

Read the [architecture](https://github.com/camera-assistant/backlog/blob/main/docs/architecture.md) first. It names the parts of the project and how they fit together.

## Plans

The plans live in the backlog repository, in [`docs/plans/`](https://github.com/camera-assistant/backlog/tree/main/docs/plans). The [web interface plan](https://github.com/camera-assistant/backlog/blob/main/docs/plans/web-interface.md) is the plan of this repository. Each issue belongs to a step of a plan. Read the plan step of your issue before you write code.

## Build, test and check

Use the Node.js version in `.nvmrc` and install the dependencies with `npm ci`.

CI (`.github/workflows/ci.yml`) runs exactly these commands. Run them before you open a pull request; all of them must pass.

```sh
npm run lint
npm run typecheck
npm run test
npm run licences
npm run build
```

- `lint` runs ESLint, where a warning fails, and Prettier in check mode. `npx prettier --write .` formats the files.
- `typecheck` runs the TypeScript compiler without output, for the root and for each package.
- `test` runs the unit tests once, with Vitest. A test file that needs a page starts with `// @vitest-environment happy-dom`. `npx vitest run <file>` runs one file.
- `licences` checks that every package in `package-lock.json` has a licence the project accepts. The list is in `scripts/licences.ts`.
- `build` builds the app into `dist/`. It fails when `dist/index.html` loads an asset from a URL that is not relative or misses the `<base>` tag, when the build contains Font Awesome's icons, and when a package in it has a licence that is not accepted there. It does not check the links in templates.

`npm run dev` runs the app against a server, and serves the demo page of the player. [README.md](README.md) describes both.

## Layout

| Path                           | What it holds                                                                                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/api/`                | The typed client for the server's API: the connection, the commands, the events, and `FakeServer`, which plays the server in tests.                                                        |
| `packages/components/`         | Reusable web components, such as the player `<ca-player>`, and their demo page.                                                                                                            |
| `app/`                         | The web app: `ca-app` (the connection to the server and the sign-in), `ca-shell` (the frame and the navigation), one file per page in `app/src/pages/`, the routes in `app/src/routes.ts`. |
| `app/src/translations/en.json` | All text of the app.                                                                                                                                                                       |
| `app/src/theme.css`            | The colours, for light and dark.                                                                                                                                                           |
| `scripts/`                     | The scripts behind the npm commands, and the plugins of the build.                                                                                                                         |

Dependencies only point one way. `app` may import from both packages. `packages/components` may import only types from `packages/api`, and nothing from `app`. `packages/api` imports from neither. The linter checks this, so the two packages stay usable outside the app.

## Conventions

- **Components.** A component is a Lit element with the prefix `ca-`, in a file named after it. A page is `ca-page-<name>` in `app/src/pages/<name>.ts` and gets its address in `app/src/routes.ts`.
- **Text.** No text for the user in a template. In the app, every text has a key in `app/src/translations/en.json` and is read with `localize()`, and the text for a failed command comes from `errorText()`. A component in `packages/components` cannot import from the app: it takes its texts as a property with English defaults, as `<ca-player>` does.
- **Colours.** Use the colour roles of `app/src/theme.css`, which carry Home Assistant's names, or in the app Web Awesome's tokens, which are set from them. No colour of your own in a component of the app, so light and dark both work. A component in `packages/components` gives each colour role a fallback, because it is also used outside the app.
- **Icons.** Icons come from `@mdi/js`. The app shows one with `iconSource()`; a component in `packages/components` draws the path in an inline `<svg>`. The build may not contain Font Awesome's icons, because of their licence.
- **Addresses.** The app also runs under a path prefix, such as Home Assistant's ingress, and the server fills in the `<base>` tag for it. A link in a template is relative to the root of the app, such as `href="cameras"`, and never starts with a slash. Code that sets or compares a full path, such as the routes and `replacePage()`, uses `withBase()`. Every URL in the build is relative, and the app loads nothing from another server. No route uses one of the server's own paths: `/ws`, `/health`, `/setup`, `/media/` and `/v0/`.
- **The API.** Pages get the client from `clientContext` and call the server only through it. The types come from the server's schema; do not write a second copy of one.
- **Tests come with the change**, next to the code they test, in `<name>.test.ts`. A bug fix comes with a test that fails without the fix. A test of a page or of the client talks to `FakeServer`; `provideClient()` in `app/src/test-client.ts` sets one up for a page.
- **Dependencies.** A new dependency follows the licence rules in [CONTRIBUTING.md](https://github.com/camera-assistant/.github/blob/main/CONTRIBUTING.md). BlueOak-1.0.0 is accepted only for a package that is not part of the build. Add a dependency to the package that uses it, and commit `package-lock.json` with it.

## What not to do

- No changes outside the scope of your issue.
- No hand edits to generated files. `packages/api/src/schema.ts` is a copy of the server's schema, made by `npm run sync-schema -- <path to a server checkout>`. `package-lock.json` changes only through npm.
- No disabled lint rules, skipped tests, `@ts-ignore` or `any` to make CI pass.
- No secrets, real camera addresses or real credentials in code, tests, fixtures or pictures. Tests use made-up cameras on the documentation addresses, such as `192.0.2.24`.

## When to stop and ask

Stop and ask before you go on when:

- the plan does not answer a design question you run into;
- your change needs the server's API to change: something its schema does not have, or something that has to work differently. The API changes in the server repository, after its plan says so. Copying the server's current schema with `npm run sync-schema` needs no question;
- your issue is labelled `Needs UX Design` and has no agreed mock-up.

## Pull requests

- One issue per pull request, and keep it small.
- Link the issue with its full address, such as `Closes https://github.com/camera-assistant/backlog/issues/<n>`, and name the plan step.
- The person who opens the pull request has read and run the change, and answers for it.

The full contribution rules are in [CONTRIBUTING.md](https://github.com/camera-assistant/.github/blob/main/CONTRIBUTING.md).
