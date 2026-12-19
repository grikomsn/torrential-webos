# Agent directives

torrential-webos is an unofficial LG webOS TV app for
[torrential](https://github.com/nexxeln/torrential). It is a sideloaded hosted
web app, not a new client: it opens the web app that the torrential server
already serves, which has its own TV mode.

## Design

1. **Launcher**: the packaged `index.html`. It asks for the server address once,
   checks it, keeps it, then replaces itself with the server's web app. The
   person must be able to change the address later, and see a clear error when
   the server does not answer.
2. **Injected script**: `webOSUserScripts/userScript.js` in the package. webOS
   runs it in every page the app opens, including the server's. Keep it small
   and make it do nothing on a page that is not torrential.

Do not fork or copy torrential's web app, and do not require changes to
torrential itself.

## Facts to build on

Tested means against a torrential 0.7.1 engine in desktop Chrome with a webOS
user agent. The owner has also used 0.1.0 on a TV with webOS 10.3.2 and reported
that it works, without going through each fact below.

- torrential's device cookie is `SameSite=Strict; HttpOnly`. A redirect from the
  `file://` launcher does not send it, so a paired TV lands on `/pair` at every
  launch. (Tested.)
- The fix: on `/pair` with no code in the hash, the injected script calls
  `location.replace("/")` once per session. That request is same-site and sends
  the cookie. The once-only guard matters: an unpaired TV is sent back to `/pair`
  and must stay there to enter a code. (Tested.)
- An iframe cannot work: torrential sends `frame-ancestors 'none'`.
- A packaged UI that calls the API from `file://` cannot work either: torrential
  refuses a foreign `Origin`, and webOS keeps no cookies for `file://` pages.
- torrential already handles arrow keys, Enter and LG's Back (key code 461).
  Set `disableBackHistoryAPI: true` so Back reaches the page. Back on
  torrential's home page does nothing, so the injected script must exit there,
  without taking Back from a search, a dialog or the player.
- `GET /.well-known/torrential` answers 200 to anyone, paired or not.
- torrential answers 403 to a request with a foreign `Origin` or a cross-site
  `Sec-Fetch-Site`. So the launcher checks a server with a `no-cors` fetch, which
  cannot read the answer, and cannot open an `https` address. (Tested.)
- torrential clears a search inside the same Back press. The injected script must
  look at the page in the capture phase, before that. (Tested.)
- webOS 25's WebAppMgr names `webOSUserScripts/userScript.js` in its binary.
- `.local` names may not resolve on a TV, so the launcher must take an IP address.
- webOS web apps draw at 1920x1080. webOS 25 is Chromium 120, webOS 24 is 108.
  The launcher and the injected script should run on old engines; torrential's
  web app itself needs a recent one.
- Out of scope for now: LG's native player for MKV and surround sound. LG's
  published Chromium source suggests it would not get the `HttpOnly` cookie.

## TV safety

The TV is in use in a living room.

- Do not launch, close or foreground an app on the TV, show a notification, or
  restart a service, unless the user asked for it in the current thread.
- Never reboot the TV unless the user asked for it in the current thread.
- `ares-launch`, `ares-inspect` and `ares-install --launch` all launch the app.
- Installing is not launching. Say which one was done.

## Releases

[RELEASING.md](RELEASING.md) has the steps. The workflow stops at a draft. Do not
publish a release unless the user asks for it in the current thread, since it
reaches people's TVs.

## Keep out of the repository

Server and TV addresses, tailnet names, passwords, pairing codes and keys. Take
the TV's address from the command line or the environment. Use documentation
addresses such as `192.0.2.10` in examples.

## Code

- youtube-webos is GPL licensed and this repository is MIT. Read it to learn how
  webOS behaves, but do not copy its code.
- Write a comment only to say why, or to say what the code can't show.
