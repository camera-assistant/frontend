# Instructions for coding agents

Read this before you change anything in this repository.

## What this repository is

The web interface of Camera Assistant (a working title), a local recorder for the cameras in a home: the cameras, the recordings, the settings and the health of the server. It is written in TypeScript with Lit, talks to the [server](https://github.com/camera-assistant/camera-assistant) over its WebSocket API, and is also shown as a panel inside Home Assistant.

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
npm run build
```

- `lint` runs ESLint, where a warning fails, and Prettier in check mode. `npx prettier --write .` formats the files.
- `typecheck` runs the TypeScript compiler without output, for the root and for each package.
- `test` runs the unit tests once, with Vitest on happy-dom. `npx vitest run <file>` runs one file.
- `build` builds the app into `dist/`. It fails when the built page has a URL that is not relative, and when the build contains Font Awesome's icons.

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
- **Text.** No text for the user in a template. Every text has a key in `app/src/translations/en.json` and is read with `localize()`. The text for a failed command comes from `errorText()`.
- **Colours.** Use the colour roles of `app/src/theme.css`, which carry Home Assistant's names, or Web Awesome's tokens, which are set from them. No colour of your own in a component, so light and dark both work.
- **Icons.** Icons come from `@mdi/js`, shown with `iconSource()`. The build may not contain Font Awesome's icons, because of their licence.
- **Addresses.** The app also runs under a path prefix, such as Home Assistant's ingress. Every address inside the app goes through `withBase()`, and every URL in the build is relative. The app loads nothing from another server. No route uses one of the server's own paths: `/ws`, `/health`, `/setup`, `/media/` and `/v0/`.
- **The API.** Pages get the client from `clientContext` and call the server only through it. The types come from the server's schema; do not write a second copy of one.
- **Tests come with the change**, next to the code they test, in `<name>.test.ts`. A bug fix comes with a test that fails without the fix. A test of a page or of the client talks to `FakeServer`; `provideClient()` in `app/src/test-client.ts` sets one up for a page.
- **Dependencies.** A new dependency follows the licence rules in [CONTRIBUTING.md](https://github.com/camera-assistant/.github/blob/main/CONTRIBUTING.md). Add it to the package that uses it, and commit `package-lock.json` with it.

## What not to do

- No changes outside the scope of your issue.
- No hand edits to generated files. `packages/api/src/schema.ts` is a copy of the server's schema, made by `npm run sync-schema -- <path to a server checkout>`. `package-lock.json` changes only through npm.
- No disabled lint rules, skipped tests, `@ts-ignore` or `any` to make CI pass.
- No secrets, real camera addresses or real credentials in code, tests, fixtures or pictures. Tests use made-up cameras on the documentation addresses, such as `192.0.2.24`.

## When to stop and ask

Stop and ask before you go on when:

- the plan does not answer a design question you run into;
- your change needs something that the server's API schema does not have. The schema changes in the server repository, after its plan says so;
- your issue is labelled `Needs UX Design` and has no agreed mock-up.

## Pull requests

- One issue per pull request, and keep it small.
- Link the issue with its full address, such as `Closes https://github.com/camera-assistant/backlog/issues/<n>`, and name the plan step.
- The person who opens the pull request has read and run the change, and answers for it.

The full contribution rules are in [CONTRIBUTING.md](https://github.com/camera-assistant/.github/blob/main/CONTRIBUTING.md).
