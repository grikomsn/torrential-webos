// Checks the version in app/appinfo.json before it can reach anyone. RELEASING.md has the rules.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const APPINFO = "app/appinfo.json";
const CHANGELOG = "CHANGELOG.md";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const numbers = (version) => version.split(".").map(Number);
const compare = (a, b) => {
  const [left, right] = [numbers(a), numbers(b)];
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
};

const errors = [];
const { version } = JSON.parse(readFileSync(APPINFO, "utf8"));

if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
  errors.push([APPINFO, `version "${version}" must be three numbers, such as 0.1.0. webOS takes no suffix.`]);
} else {
  if (!readFileSync(CHANGELOG, "utf8").split("\n").includes(`## ${version}`)) {
    errors.push([CHANGELOG, `Add a "## ${version}" section that says what changed.`]);
  }
  const released = git("tag", "--list", "v*")
    .split("\n")
    .map((tag) => tag.slice(1))
    .filter((tag) => /^\d+\.\d+\.\d+$/.test(tag))
    .sort(compare)
    .pop();
  if (released && compare(version, released) < 0) {
    errors.push([APPINFO, `version ${version} is lower than ${released}, which is released.`]);
  } else if (released === version && git("diff", "--name-only", `v${released}`, "HEAD", "--", "app")) {
    errors.push([APPINFO, `The app changed since ${released} was released. Raise the version and add it to ${CHANGELOG}.`]);
  }
}

for (const [file, message] of errors) console.log(process.env.GITHUB_ACTIONS ? `::error file=${file}::${message}` : `${file}: ${message}`);
if (!errors.length) console.log(`version ${version}: OK`);
process.exit(errors.length ? 1 : 0);
