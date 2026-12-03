import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { FRAME_URLS } from "./lib/frames";
import "./styles.css";

// Only in the built app: the dev server would fight the service worker's caching.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register("./sw.js")
      .then(() => {
        // On the first visit the page loaded before the worker took control, so nothing
        // is cached yet. Once it controls the page, request the shell and everything the
        // page loaded again, through the worker, which caches all it fetches.
        if (!navigator.serviceWorker.controller) {
          return new Promise<void>((resolve) => {
            navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
          });
        }
      })
      .then(() => {
        // The frames are named outright: the resource list alone misses images that are
        // still downloading at this point.
        const resources = performance.getEntriesByType("resource").map((entry) => entry.name);
        for (const url of new Set(["./", ...FRAME_URLS, ...resources])) {
          if (!url.startsWith("http") || url.startsWith(window.location.origin)) void fetch(url).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
