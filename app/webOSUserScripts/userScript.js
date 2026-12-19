// webOS runs this in every page the app opens. ES5, because old TVs run it too.
(function () {
  "use strict";

  var BACK = 461;
  var ARROWS = [37, 38, 39, 40];
  var TRIED = "torrential-webos:tried-home";

  if (window.top !== window) return;

  function isTorrential() {
    return /^http/.test(location.protocol) && /(^| )torrential$/.test(document.title);
  }

  function onPairPage() {
    return location.pathname === "/pair";
  }

  function onHomePage() {
    return location.pathname === "/" && !/[?&]q=[^&]/.test(location.search);
  }

  // The launcher's redirect is cross-site, so it arrives without torrential's SameSite=Strict
  // cookie and a paired TV is sent to /pair. Asking again from here sends the cookie. A TV that
  // really is not paired comes straight back, and must then stay to enter its code.
  function retryHome() {
    if (!onPairPage() || !isTorrential()) return;
    // torrential reads a pairing code from the hash the same way.
    if (location.hash.replace(/\D/g, "").length === 6) return;
    try {
      if (sessionStorage.getItem(TRIED)) return;
      sessionStorage.setItem(TRIED, "1");
    } catch (e) {
      // Without a record of the try, trying could loop.
      return;
    }
    location.replace("/");
  }

  function exit() {
    window.close();
    // Reached only where the TV does not let a page close its app.
    setTimeout(function () {
      var system = window.webOSSystem || window.PalmSystem;
      if (system && system.platformBack) system.platformBack();
    }, 1000);
  }

  // Runs in the capture phase, before torrential clears a search: after that, the page it was
  // pressed on looks like the home page.
  function onKeyDown(event) {
    if (event.defaultPrevented || !isTorrential()) return;
    var active = document.activeElement;
    var typing = active && active.tagName === "INPUT";

    // The pairing page has no arrow keys of its own, so this is the way back to its field.
    if (onPairPage() && !typing && ARROWS.indexOf(event.keyCode) !== -1) {
      var code = document.getElementById("code");
      if (code) code.focus();
      return;
    }

    if (event.keyCode !== BACK || !(onHomePage() || onPairPage())) return;
    // Held down on another page, Back repeats after that page has led home.
    if (event.repeat) return;
    // torrential marks an open dialog or list with this, and closes it on Back.
    if (document.querySelector("[data-overlay]")) return;
    event.preventDefault();
    if (typing) active.blur();
    else exit();
  }

  window.addEventListener("keydown", onKeyDown, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", retryHome);
  else retryHome();
})();
