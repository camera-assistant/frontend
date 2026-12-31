# Camera Assistant frontend

The web interface of Camera Assistant (a working title): the camera overview, recordings and settings.

It talks to the [Camera Assistant server](https://github.com/camera-assistant/camera-assistant) and is shown as a panel inside [Home Assistant](https://www.home-assistant.io/).

## Status

The project has just started. The repository holds the project setup, the API client, the video player, the frame of the app (navigation, theme and sign-in), the page to manage cameras, the settings for recording and the page that shows the health of the server. The other pages are still empty. There is nothing to install yet.

The plan and the open tasks are in the [backlog](https://github.com/camera-assistant/backlog).

## Layout

| Folder                | Holds                                                 |
| --------------------- | ----------------------------------------------------- |
| `packages/api`        | the typed client for the server's API                 |
| `packages/components` | reusable web components, built with Lit               |
| `app`                 | the web app: pages, navigation, settings and its text |

`app` may import from both packages. `packages/components` may import only types from `packages/api`, and nothing from `app`. `packages/api` imports from neither. The linter checks this.

All text of the app is in `app/src/translations/en.json`. The colours, for light and dark, are in `app/src/theme.css`.

The build may not contain Font Awesome's icons, because of their licence, and the app loads nothing from another server. Web Awesome has some of these icons built in and fetches the others, so the build replaces its two icon libraries with `app/src/system-icons.ts` and `app/src/default-icons.ts`.

## Development

Use the Node.js version in `.nvmrc` and install the dependencies with `npm ci`. CI runs the same five commands:

| Command             | Does                                                                   |
| ------------------- | ---------------------------------------------------------------------- |
| `npm run lint`      | runs ESLint, and Prettier in check mode                                |
| `npm run typecheck` | runs the TypeScript compiler without output                            |
| `npm test`          | runs the unit tests                                                    |
| `npm run licences`  | checks the licences of the dependencies                                |
| `npm run build`     | builds the app into `dist/` and checks its URLs and the licences in it |

### Run it against a server

Start a [Camera Assistant server](https://github.com/camera-assistant/camera-assistant) with its API on, then run:

```sh
CA_SERVER=http://127.0.0.1:18557 npm run dev
```

`CA_SERVER` is the address of the server's API. The one above is the default. Vite prints the address of the app, and passes `ws` and `setup` on to the server.

### The server's schema

The types in `packages/api/src/schema.ts` are a copy of the server's schema. To update them, run `npm run sync-schema -- <path to a server checkout>`. Do not edit the file by hand.

### The player

`<ca-player>` in `packages/components` plays a recording from an HLS or an MP4 address. It uses the browser's own HLS in Safari and [hls.js](https://github.com/video-dev/hls.js) elsewhere. To try it on its own, run `npm run dev` and open `/demo/` on the address that Vite prints.

The demo page plays a small test stream in the shape of the server's recordings, from `packages/components/demo/stream`. To make it again, run `npm run make-test-stream`. This needs [FFmpeg](https://ffmpeg.org/) with `libx264` and `libx265`.

## How the server picks up the build

- A version tag such as `v0.1.0` creates a [release](https://github.com/camera-assistant/frontend/releases) with `camera-assistant-frontend-0.1.0.tar.gz`, the contents of `dist/` and the licence, and a `.sha256` file to check it.
- The server image pins one frontend version and copies the files in.
- The server serves these files. It does not build them.
- Every URL in the build is relative, so the app also works under a path prefix, such as Home Assistant's ingress.
- The server answers every address of the app, such as `/cameras/front-door`, with `index.html`. In it, it replaces the address in `<base href="./">` with the path back to the app root. `baseHref()` in `scripts/base-href.ts` has the rule.

## License

Apache License 2.0. See [LICENSE](LICENSE).
