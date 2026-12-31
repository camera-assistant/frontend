import type { RouteConfig } from "@lit-labs/router";
import { html } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { withBase } from "./base-path";
import "./pages/camera";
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
  route("/cameras", () => html`<ca-page-cameras></ca-page-cameras>`),
  route("/cameras/:id", ({ id }) =>
    // Another camera gets a page of its own, so no dialog stays open on it.
    keyed(id, html`<ca-page-camera .cameraId=${id ?? ""}></ca-page-camera>`),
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
