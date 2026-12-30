/* Service Worker: same-scope update checks; no record or cache deletion. */
(function () {
  "use strict";
  if (location.hostname==="appassets.androidplatform.net" || !("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;

  var sw = navigator.serviceWorker, registration = null, flight = null;
  var previous = sw.controller || null, available = false, phase = navigator.onLine === false ? "offline" : "idle";
  var observed = new WeakSet(), watched = new WeakSet(), listeners = new Set();
  var workerSerial = 0, failedWorker = false, pendingWorker = null;

  function snapshot() {
    return Object.freeze({phase: phase, busy: phase === "checking" || phase === "installing"});
  }
  function setPhase(next) {
    // A controller replacement is sticky for this document. Never claim
    // the new version number, or replace the old page's signature pin.
    next = available ? "available" : next;
    if (phase === next) return;
    phase = next;
    var info = snapshot();
    listeners.forEach(function (listener) { try { listener(info); } catch (_) {} });
  }
  function observe(reg, worker) {
    if (!worker || observed.has(worker)) return;
    observed.add(worker);
    var serial = ++workerSerial;
    failedWorker = false;
    pendingWorker = worker;
    function changed() {
      if (registration !== reg || serial !== workerSerial || available) return;
      if (worker.state === "redundant") {
        pendingWorker = null;
        failedWorker = true;
        setPhase(navigator.onLine === false ? "offline" : "error");
      } else if (worker.state === "installing" || worker.state === "installed" || worker.state === "activating" ||
                 (worker.state === "activated" && previous && sw.controller !== worker)) {
        // Installed/waiting is not readiness: wait for browser activation and
        // control of this page. The update may yet fail its signed precache.
        setPhase(navigator.onLine === false ? "offline" : "installing");
      } else if (worker.state === "activated" && !available) {
        pendingWorker = null;
        setPhase(navigator.onLine === false ? "offline" : "unchanged");
      }
    }
    if (typeof worker.addEventListener === "function") worker.addEventListener("statechange", changed);
    changed();
  }
  function watch(reg) {
    if (!watched.has(reg)) {
      watched.add(reg);
      if (typeof reg.addEventListener === "function") reg.addEventListener("updatefound", function () {
        if (registration === reg) observe(reg, reg.installing);
      });
    }
    observe(reg, reg.installing || reg.waiting);
  }
  if (typeof sw.addEventListener === "function") sw.addEventListener("controllerchange", function () {
    var current = sw.controller || null;
    // The initial installation has no previous controller. Reloading is
    // required only for a genuine replacement of the controlling worker.
    if (previous && current && previous !== current) available = true;
    if (current) previous = current;
    if (current && pendingWorker === current) pendingWorker = null;
    if (available) setPhase("available");
    else if (current) setPhase(navigator.onLine === false ? "offline" : "unchanged");
  });

  async function performCheck() {
    if (available) { setPhase("available"); return snapshot(); }
    if (navigator.onLine === false) { setPhase("offline"); return snapshot(); }
    setPhase("checking");
    failedWorker = false;
    try {
      // A first install that fails can leave an empty, unregistered object.
      // Re-register on the very next explicit retry rather than attempting
      // update() on that dead object (which fails before requesting bytes).
      if (registration && !registration.active && !registration.installing && !registration.waiting)
        registration = null;
      if (!registration) registration = await sw.register("sw.js", { updateViaCache: "none" });
      watch(registration);
      if (pendingWorker || registration.installing || registration.waiting || registration.active?.state === "activating") {
        setPhase(navigator.onLine === false ? "offline" : "installing");
        return snapshot();
      }
      if (typeof registration.update !== "function") { setPhase("error"); return snapshot(); }
      await registration.update();
      if (available) { setPhase("available"); return snapshot(); }
      watch(registration);
      if (navigator.onLine === false) setPhase("offline");
      else if (failedWorker) setPhase("error");
      else if (pendingWorker || registration.installing || registration.waiting || registration.active?.state === "activating") setPhase("installing");
      else setPhase("unchanged");
    } catch (_) {
      // Do not infer the reason from a failed fetch (connectivity, changed
      // bytes, invalid signature or cache quota are distinct possibilities).
      if (!available) {
        registration = null;
        pendingWorker = null;
        setPhase(navigator.onLine === false ? "offline" : "error");
      }
    }
    return snapshot();
  }
  function check() {
    if (flight) return flight;
    if (phase === "installing" && pendingWorker) return Promise.resolve(snapshot());
    // Assign the in-flight task before callbacks can recursively invoke check.
    flight = Promise.resolve().then(performCheck).finally(function () { flight = null; });
    return flight;
  }
  Object.defineProperty(window, "PP_PWA_UPDATE", {value: Object.freeze({
    snapshot: snapshot,
    check: check,
    subscribe: function (listener) {
      if (typeof listener !== "function") return function () {};
      listeners.add(listener);
      return function () { listeners.delete(listener); };
    }
  })});
  // The existing background check remains; a manual check shares the same
  // request and can retry after failure. No autonomous page navigation.
  window.addEventListener("load", function () { void check(); });
  if (typeof document !== "undefined") {
    window.addEventListener("offline", function () { if (!available) setPhase("offline"); });
    window.addEventListener("online", function () {
      if (phase === "offline") {
        var pending = pendingWorker || registration && (registration.installing || registration.waiting || registration.active?.state === "activating");
        // Offline notification does not necessarily cancel a pending native
        // script request. On reconnect keep its truthful in-flight phase.
        setPhase(pending ? "installing" : flight ? "checking" : "idle");
      }
    });
  }
})();
