# Camera Assistant frontend

The web interface of Camera Assistant (a working title): the camera overview, recordings and settings.

It talks to the [Camera Assistant server](https://github.com/camera-assistant/camera-assistant) and is shown as a panel inside [Home Assistant](https://www.home-assistant.io/).

## Status

The project has just started. The repository holds the project setup, the API client and an app that shows only its name and version. There is nothing to install yet.

The plan and the open tasks are in the [backlog](https://github.com/camera-assistant/backlog).

## Layout

| Folder                | Holds                                                 |
| --------------------- | ----------------------------------------------------- |
| `packages/api`        | the typed client for the server's API                 |
| `packages/components` | reusable web components, built with Lit               |
| `app`                 | the web app: pages, navigation, settings and its text |

`app` may import from both packages. `packages/components` may import only types from `packages/api`, and nothing from `app`. `packages/api` imports from neither. The linter checks this.

All text of the app is in `app/src/translations/en.json`.

## Development

Use the Node.js version in `.nvmrc` and install the dependencies with `npm ci`. CI runs the same four commands:

| Command             | Does                                            |
| ------------------- | ----------------------------------------------- |
| `npm run lint`      | runs ESLint, and Prettier in check mode         |
| `npm run typecheck` | runs the TypeScript compiler without output     |
| `npm test`          | runs the unit tests                             |
| `npm run build`     | builds the app into `dist/` and checks its URLs |

The types in `packages/api/src/schema.ts` are a copy of the server's schema. To update them, run `npm run sync-schema -- <path to a server checkout>`. Do not edit the file by hand.

## How the server picks up the build

- A version tag such as `v0.1.0` creates a [release](https://github.com/camera-assistant/frontend/releases) with `camera-assistant-frontend-0.1.0.tar.gz`, the contents of `dist/` and the licence, and a `.sha256` file to check it.
- The server image pins one frontend version and copies the files in.
- The server serves these files. It does not build them.
- Every URL in the build is relative, so the app also works under a path prefix, such as Home Assistant's ingress.

## License

Apache License 2.0. See [LICENSE](LICENSE).
