# Releasing

`version` in [`app/appinfo.json`](app/appinfo.json) decides everything: what the
TV shows, the name of the package, and the tag.

1. In a pull request, raise `version` and add a `## <version>` section to
   [CHANGELOG.md](CHANGELOG.md).
2. Merge it. The [Release workflow](.github/workflows/release.yaml) makes a
   **draft** release with the package. Until it is published, each push to
   `main` that changes the app or its changelog makes the draft again.
3. Download the `.ipk` from the draft into `dist/`, install it with
   `npm run tv:install -- <tv address>`, and try it on a TV: open, pair, open
   again, play something, and leave with Back. CI cannot do this step, which is
   why the release waits as a draft.
4. Check that CI passed on that commit, then publish the draft. GitHub adds the
   `v<version>` tag, and Homebrew Channel offers the update.

## What is in a release

| File | For |
| --- | --- |
| `<id>_<version>_all.ipk` | The app |
| `<id>.manifest.json` | Homebrew Channel: the version, address and SHA-256 of the package |
| `apps.json` | Homebrew Channel: a repository that lists only this app |

The package has a build provenance attestation, which this checks:

```sh
gh attestation verify <file>.ipk --repo grikomsn/torrential-webos
```

## What CI enforces

`Version and changelog` in [CI](.github/workflows/ci.yaml) runs
[`check-version.js`](scripts/check-version.js):

- `version` is three numbers, as webOS takes no suffix.
- `CHANGELOG.md` has a section for it.
- It is not lower than the latest release, and it is higher if anything in
  `app/` changed since.

## Dependency updates (Renovate)

| Pull request | What you do |
| --- | --- |
| **GitHub Actions**, **Test tools** | Nothing. They merge once CI passes. |
| **torrential** | Nothing. It merges once the tests pass against the new engine. If they fail, the app needs a change. |
| **@webos-tools/cli** | It makes the package, so try one on a TV, then merge. |
