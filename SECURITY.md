# Security policy

This repository is a webOS app that opens a torrential server's own web app.
Please report security problems privately.

## What to report here

Problems in this repository's own code: the launcher and the injected script in
[`app/`](app/), and the scripts and workflows that package, install and release
it. For example:

- A web page that can read or change the saved server address, or make the
  injected script act on a page that is not torrential.
- A server that can make the launcher do more than open it.
- An install script that runs more on the TV than it says.

Report them through
[GitHub private vulnerability reporting](https://github.com/grikomsn/torrential-webos/security/advisories/new).
Please don't open a public issue.

## What to report elsewhere

- torrential, including pairing and its web app:
  <https://github.com/nexxeln/torrential/security>
- Homebrew Channel: <https://github.com/webosbrew/webos-homebrew-channel>
- webOS itself: <https://lgsecurity.lge.com>

## Good to know

The app opens torrential over plain `http`, so anyone on the same network can
see that traffic. Use it on a network you trust, or over Tailscale, which
encrypts it.

## Supported versions

Only the latest release gets fixes.
