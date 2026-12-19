// Writes the files that Homebrew Channel reads, next to the package: the app's manifest, and a
// repository that lists only this app.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const SOURCE = "https://github.com/grikomsn/torrential-webos";

const { id, version, type, title, appDescription } = JSON.parse(readFileSync("app/appinfo.json", "utf8"));
const file = `${id}_${version}_all.ipk`;
const ipk = readFileSync(`dist/${file}`);
// The release's own address, so a manifest never points at another version's package.
const release = `${SOURCE}/releases/download/v${version}`;

const manifest = {
  id,
  version,
  type,
  title,
  appDescription,
  iconUri: `https://raw.githubusercontent.com/grikomsn/torrential-webos/v${version}/app/icon130.png`,
  sourceUrl: SOURCE,
  rootRequired: false,
  ipkUrl: `${release}/${file}`,
  ipkHash: { sha256: createHash("sha256").update(ipk).digest("hex") },
  ipkSize: ipk.length,
};
const repository = {
  paging: { page: 1, count: 1, maxPage: 1, itemsTotal: 1 },
  packages: [
    {
      id,
      title,
      iconUri: manifest.iconUri,
      manifestUrl: `${release}/${id}.manifest.json`,
      manifest,
      pool: "main",
      category: "streaming",
      shortDescription: appDescription,
    },
  ],
};

writeFileSync(`dist/${id}.manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync("dist/apps.json", `${JSON.stringify(repository, null, 2)}\n`);
console.log(`Wrote dist/${id}.manifest.json and dist/apps.json for ${version}`);
