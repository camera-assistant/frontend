import type { RouteConfig } from "@lit-labs/router";
import { html } from "lit";
import { withBase } from "./base-path";
import "./pages/cameras";
import "./pages/event";
import "./pages/events";
import "./pages/health";
import "./pages/not-found";
import "./pages/settings";

/**
 * The address of every page. A slash at the end is allowed.
 */
export const routes: RouteConfig[] = [
  // One route, so the list stays when a camera opens on top of it.
  route(
    "/cameras{/:id}?",
    ({ id }) => html`<ca-page-cameras .cameraId=${id}></ca-page-cameras>`,
  ),
  route("/events", () => html`<ca-page-events></ca-page-events>`),
  route(
    "/events/:id",
    ({ id }) => html`<ca-page-event .eventId=${id ?? ""}></ca-page-event>`,
  ),
  route("/settings", () => html`<ca-page-settings></ca-page-settings>`),
  // The server answers `/health` itself, so the Health page has another address.
  route("/status", () => html`<ca-page-health></ca-page-health>`),
];

/**
 * The page for every other address.
 */
export const notFound = {
  render: () => html`<ca-page-not-found></ca-page-not-found>`,
};

function route(path: string, render: RouteConfig["render"]): RouteConfig {
  return { path: `${withBase(path)}{/}?`, render };
}
