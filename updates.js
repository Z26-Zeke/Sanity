// Switch shells immediately. Defer a reload while a form or sign-in is active.
export function watchUpdates(canReload) {
  if (!("serviceWorker" in navigator)) return;
  const workers = navigator.serviceWorker;
  let current = workers.controller;
  let pending = false;
  function refresh() {
    if (pending && !document.hidden && canReload()) {
      pending = false;
      location.reload();
    }
  }
  workers.addEventListener("controllerchange", () => {
    if (current && current !== workers.controller) pending = true;
    current = workers.controller;
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  document.addEventListener("close", refresh, true);
  workers
    .register("./sw.js", { updateViaCache: "none" })
    .then((registration) => {
      const check = () => {
        if (navigator.onLine && !document.hidden && !registration.installing)
          registration.update().catch(() => {});
      };
      addEventListener("online", check);
      document.addEventListener("visibilitychange", check);
      setInterval(check, 5 * 60 * 1000);
    })
    .catch(() => console.warn("Offline updates unavailable"));
  setInterval(refresh, 1500);
}

// Transfer the writing lease only when the current tab has finished saving.
export function startEditor(start, lock, canRelease) {
  const tabs = new BroadcastChannel("sanity-editor");
  function waiting(message) {
    lock(message);
    const button = document.querySelector("article button");
    button.textContent = "Use Sanity here";
    button.onclick = () => {
      button.disabled = true;
      tabs.postMessage("request");
      setTimeout(() => location.reload(), 650);
    };
  }
  navigator.locks.request(
    "sanity-editor",
    { ifAvailable: true },
    async (lease) => {
      if (!lease)
        return waiting(
          "Another tab is editing. Finish any open form there before switching.",
        );
      let ready = false;
      const hold = new Promise((resolve) => {
        tabs.onmessage = ({ data }) => {
          if (data === "request" && ready && canRelease()) {
            waiting("Editing moved to another tab.");
            resolve();
          }
        };
        addEventListener("pagehide", resolve, { once: true });
      });
      try {
        await start();
      } catch {
        lock("Could not open workspace. Check browser storage or reconnect.");
      }
      ready = true;
      await hold;
      tabs.close();
    },
  );
  addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}
