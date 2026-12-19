<img src="art/icon.svg" width="64" height="64" alt="">

# torrential-webos

An LG webOS TV app for [torrential](https://github.com/nexxeln/torrential). It
opens the web app of a torrential server on your home network, such as
[ha-torrential](https://github.com/grikomsn/ha-torrential), full screen and
driven by the TV's remote.

> Early version. It is tested in desktop Chrome against a real torrential
> engine. It has not been run on a TV yet.

## What you need

- A torrential server that the TV can reach over plain `http`, and its IP
  address. A Tailscale name works too, if the TV is on your tailnet. Many TVs
  cannot find `.local` names.
- An LG TV with
  [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel).
  torrential's web app needs a recent browser engine, so webOS 25 is the version
  to expect it to work on.

## Install

### From Homebrew Channel

1. In Homebrew Channel, open the settings with the gear, and choose
   **Add repository**.
2. Enter this address:

   ```text
   https://github.com/grikomsn/torrential-webos/releases/latest/download/apps.json
   ```

3. Go back to the list, open **torrential** and choose **Install**.

Updates show up in the same place.

### From your computer

This needs a rooted TV that you can reach over SSH as root with a key, and
Node.js 22 or newer.

```sh
npm ci
npm run package
npm run tv:install -- 192.0.2.10
```

Give your TV's address, or set it in `TV_HOST`. Add a user, as in
`user@192.0.2.10`, if it is not `root`. The command installs the app or replaces
an older version, and checks that the TV lists it. It never launches the app, and
it stops if the app is open on the TV.

## Open and pair

1. Open **torrential** from the TV's app list.
2. Enter the address of your server and press Enter on the keyboard. Port 47919
   is used unless you add another, as in `192.0.2.10:8080`.
3. The TV shows torrential's pairing page. On the computer that runs torrential,
   choose **Add a device**, or run `torrential devices add`, and enter the
   six-digit code on the TV.

The TV remembers the server and the pairing. To use another server, press OK on
**Change address** while the app says "Opening torrential".

Back works as it does in torrential. On the home page it closes the app.

## Limits

- `https` addresses do not work. torrential refuses them when an app opens them.
- The app can tell that something answers at an address, but not that it is
  torrential.
- Video plays in the TV's web engine, as it would in the TV's browser.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) says how to build and test, and
[RELEASING.md](RELEASING.md) how a release is made. Report security problems
[privately](SECURITY.md).

This is an unofficial community project, not affiliated with or endorsed by the
torrential project or LG Electronics. Download only what you have the right to.

[MIT licensed](LICENSE).
