// ES5, because old TVs run it too.
(function () {
  "use strict";

  var DEFAULT_PORT = 47919;
  var SAVED = "torrential-webos:address";
  // Long enough to read the screen and press OK before torrential takes over.
  var PAUSE_MS = 2500;
  var TIMEOUT_MS = 8000;
  var BACK = 461;
  var UP = 38;
  var DOWN = 40;

  function $(id) {
    return document.getElementById(id);
  }

  var opening = $("opening");
  var form = $("form");
  var field = $("address");
  var connect = $("connect");
  var message = $("message");
  // Counts attempts, so an answer to one the person has left is ignored.
  var attempt = 0;

  function saved() {
    try {
      return localStorage.getItem(SAVED);
    } catch (e) {
      return null;
    }
  }

  function save(address) {
    try {
      localStorage.setItem(SAVED, address);
    } catch (e) {
      // The address still works now, and is asked for again at the next launch.
    }
  }

  function validHost(host) {
    if (/^[\d.]+$/.test(host)) {
      var parts = host.split(".");
      return (
        parts.length === 4 &&
        parts.every(function (part) {
          return /^\d{1,3}$/.test(part) && Number(part) <= 255;
        })
      );
    }
    return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host) || /^\[[0-9a-f:.]+\]$/.test(host);
  }

  /** What was typed as `{ address }`, or `{ error }` to show. */
  function parse(typed) {
    var text = typed.replace(/\s/g, "").toLowerCase();
    if (!text) return { error: "Enter the address of your torrential server." };
    // torrential refuses a page opened from an app over https, where browsers say it is cross-site.
    if (/^https:/.test(text)) return { error: "https addresses do not work here. Use the server's http address on your home network." };
    var match = /^(?:http:\/\/)?(\[[^\]]*\]|[^\/:?#]*)(?::(\d+))?(?:[\/?#].*)?$/.exec(text);
    var port = match && match[2] ? Number(match[2]) : DEFAULT_PORT;
    if (!match || !validHost(match[1]) || port < 1 || port > 65535) {
      return { error: "That is not an address. Enter one such as 192.0.2.10 or 192.0.2.10:" + DEFAULT_PORT + "." };
    }
    return { address: "http://" + match[1] + ":" + port };
  }

  /** Calls `done(true)` when something answers at `address`, and `done(false)` when nothing does in time. */
  function check(address, done) {
    var settled = false;
    function settle(answered) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done(answered);
    }
    var timer = setTimeout(function () {
      settle(false);
    }, TIMEOUT_MS);
    if (!window.fetch) return settle(true);
    // no-cors, because torrential refuses a request that carries an Origin. The answer cannot be
    // read then, so this tells whether a server is there, not that it is torrential.
    fetch(address + "/.well-known/torrential", { mode: "no-cors", cache: "no-store" }).then(
      function () {
        settle(true);
      },
      function () {
        settle(false);
      }
    );
  }

  function unanswered(address) {
    return (
      "No answer from " +
      address +
      ". " +
      (/\.local:\d+$/.test(address)
        ? "Many TVs cannot find .local names, so try the server's IP address."
        : "Check the address, and that the server is on and on the same network as this TV.")
    );
  }

  function say(text, error) {
    message.textContent = text;
    message.className = error ? "error" : "";
  }

  function showForm(address, error) {
    attempt++;
    opening.hidden = true;
    form.hidden = false;
    field.value = address ? address.replace(/^http:\/\//, "") : "";
    say(error || "", true);
    // Focus on the field opens the on-screen keyboard. After an error, trying again comes first.
    (error ? connect : field).focus();
  }

  function open(address) {
    location.replace(address + "/");
  }

  function openSaved(address) {
    var mine = ++attempt;
    var paused = false;
    var answered = false;
    function ready() {
      if (mine === attempt && paused && answered) open(address);
    }
    form.hidden = true;
    opening.hidden = false;
    $("opening-address").textContent = address;
    $("change").focus();
    setTimeout(function () {
      paused = true;
      ready();
    }, PAUSE_MS);
    check(address, function (ok) {
      if (mine !== attempt) return;
      if (!ok) return showForm(address, unanswered(address));
      answered = true;
      ready();
    });
  }

  function submit(event) {
    event.preventDefault();
    var parsed = parse(field.value);
    if (parsed.error) {
      say(parsed.error, true);
      field.focus();
      return;
    }
    var mine = ++attempt;
    say("Looking for " + parsed.address, false);
    check(parsed.address, function (ok) {
      if (mine !== attempt) return;
      if (!ok) {
        say(unanswered(parsed.address), true);
        connect.focus();
        return;
      }
      save(parsed.address);
      open(parsed.address);
    });
  }

  function exit() {
    window.close();
    // Reached only where the TV does not let a page close its app.
    setTimeout(function () {
      var system = window.webOSSystem || window.PalmSystem;
      if (system && system.platformBack) system.platformBack();
    }, 1000);
  }

  function onKeyDown(event) {
    var active = document.activeElement;
    if (event.keyCode === BACK) {
      event.preventDefault();
      if (event.repeat) return;
      // The first Back leaves the keyboard, so it does not close the app halfway through an address.
      if (active === field) connect.focus();
      else exit();
    } else if (event.keyCode === UP || event.keyCode === DOWN) {
      event.preventDefault();
      if (form.hidden) $("change").focus();
      else (event.keyCode === UP ? field : connect).focus();
    }
  }

  document.addEventListener("keydown", onKeyDown);
  form.addEventListener("submit", submit);
  // An edit drops the answer still on its way for the address before it.
  field.addEventListener("input", function () {
    attempt++;
    say("", false);
  });
  $("change").addEventListener("click", function () {
    showForm(saved());
  });

  var address = saved();
  if (address) openSaved(address);
  else showForm();
})();
