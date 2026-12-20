// Shared route loaders: React.lazy and intent/idle prefetching use the
// same dynamic imports, so a page chunk is requested at most once.
export const routeLoaders = {
  "/tasks": () => import("../pages/Tasks"),
  "/calendar": () => import("../pages/Calendar"),
  "/timetable": () => import("../pages/Timetable"),
  "/targets": () => import("../pages/Targets"),
  "/journal": () => import("../pages/Journal"),
  "/diet": () => import("../pages/Diet"),
  "/insights": () => import("../pages/Insights"),
  "/placement": () => import("../pages/Placement"),
  "/settings": () => import("../pages/Settings"),
  "/more": () => import("../pages/More"),
  "/signup": () => import("../pages/Signup"),
  "/verify-email": () => import("../pages/VerifyEmail"),
  "/reset-password": () => import("../pages/ResetPassword"),
};

const pending = new Map();

export function prefetchRoute(path) {
  const load = routeLoaders[path];
  if (!load) return Promise.resolve();
  if (!pending.has(path)) {
    pending.set(
      path,
      load().catch((error) => {
        pending.delete(path);
        throw error;
      }),
    );
  }
  return pending.get(path);
}

const MAIN_ROUTES = ["/tasks", "/calendar", "/timetable", "/targets", "/placement", "/settings"];

// Warm the main navigation chunks only after the first screen is idle.
// Respect Data Saver / very slow connections; hover, focus and touch
// intent prefetching still work when the user shows interest in a page.
export function prefetchMainRoutesWhenIdle() {
  const connection = navigator.connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return () => {};

  let cancelled = false;
  const warm = async () => {
    for (const path of MAIN_ROUTES) {
      if (cancelled) return;
      try {
        await prefetchRoute(path);
      } catch {
        // A failed prefetch is harmless; normal navigation will retry.
      }
    }
  };

  let idleId;
  let timerId;
  if ("requestIdleCallback" in window) {
    idleId = window.requestIdleCallback(warm, { timeout: 2500 });
  } else {
    timerId = window.setTimeout(warm, 1200);
  }

  return () => {
    cancelled = true;
    if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
    if (timerId !== undefined) window.clearTimeout(timerId);
  };
}
