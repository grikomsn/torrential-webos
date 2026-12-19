# Contributing

Changes of any size are welcome. For more than a small one, open an issue first.

## Set up

You need Node.js 22 or newer, Docker and Google Chrome.

```sh
npm ci
npm run lint       # the app is ES5, and the scripts parse
npm test           # the launcher and the injected script, in Chrome
npm run package    # the .ipk, into dist/
```

The tests start throwaway torrential engines in Docker and remove them.
`CHROME_PATH` runs them in another Chromium. CI also runs them in Chrome 120,
which is what webOS 25 is built on.

## The code

- `app/` is what goes in the package. `index.html` and `launcher.js` are the
  launcher, and webOS runs `webOSUserScripts/userScript.js` in every page the
  app opens. Both are ES5 with no build step.
- `art/` has the drawings of the icons and the splash. After a change, run
  `npm run art`, which needs `rsvg-convert`.
- `scripts/` packages, checks and installs the app.
- [AGENTS.md](AGENTS.md) has the design and what was learned about torrential
  and webOS. Read it first.

Keep out of the app anything that torrential does itself, and any list of
torrent sites, trackers or indexers.

## Try it on a TV

Desktop Chrome does not show how a TV's keyboard, remote or player behave. Say in
the pull request which TV and webOS version you tried, or that you did not.

`npm run tv:install -- <tv address>` installs the package over SSH. It does not
launch it, and it stops if the app is open.
