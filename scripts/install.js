// Installs the packaged app on a TV over SSH. It never launches the app.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";

const USAGE = "usage: npm run tv:install -- [user@]<tv address>   (or set TV_HOST)";
const SSH = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=10", "-o", "LogLevel=ERROR"];
const INSTALL_MS = 120_000;

const target = process.argv[2] ?? process.env.TV_HOST;
if (!target || target.startsWith("-")) fail(USAGE);
const tv = target.includes("@") ? target : `root@${target}`;

const { id, version } = JSON.parse(readFileSync(new URL("../app/appinfo.json", import.meta.url)));
const remote = `/tmp/${id}.ipk`;
let ipk;
try {
  ipk = readFileSync(new URL(`../dist/${id}_${version}_all.ipk`, import.meta.url));
} catch {
  fail(`There is no package for version ${version}. Run "npm run package" first.`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** `-tt` because luna-send can print nothing, and still exit 0, without a terminal. */
async function luna(uri, payload = {}) {
  const command = `luna-send -n 1 '${uri}' '${JSON.stringify(payload)}'`;
  const { stdout } = await promisify(execFile)("ssh", ["-tt", ...SSH, tv, command], { maxBuffer: 2 ** 26, timeout: 30_000 });
  if (!stdout.trim()) throw new Error(`The TV answered nothing to ${uri}`);
  const answer = JSON.parse(stdout);
  if (answer.returnValue !== true) throw new Error(`${uri}: ${stdout.trim()}`);
  return answer;
}

async function installed() {
  const { apps } = await luna("luna://com.webos.applicationManager/listApps");
  return apps.find((app) => app.id === id);
}

function upload() {
  return new Promise((resolve, reject) => {
    const ssh = spawn("ssh", ["-T", ...SSH, tv, `cat > '${remote}' && sha256sum '${remote}'`], { stdio: ["pipe", "pipe", "inherit"] });
    let output = "";
    ssh.stdout.on("data", (data) => (output += data));
    ssh.on("error", reject);
    ssh.on("close", () => {
      const same = output.startsWith(createHash("sha256").update(ipk).digest("hex"));
      same ? resolve() : reject(new Error("The package did not reach the TV whole"));
    });
    ssh.stdin.on("error", () => {});
    ssh.stdin.end(ipk);
  });
}

/** The call Homebrew Channel installs with. Status 30 means done. */
function install() {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ id, ipkUrl: remote, subscribe: true });
    const ssh = spawn("ssh", ["-tt", ...SSH, tv, `luna-send -i 'luna://com.webos.appInstallService/dev/install' '${payload}'`], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    const timer = setTimeout(() => finish(new Error("The TV did not finish installing in time")), INSTALL_MS);
    const finish = (error) => {
      clearTimeout(timer);
      ssh.kill();
      error ? reject(error) : resolve();
    };
    let pending = "";
    ssh.stdout.on("data", (data) => {
      const lines = (pending + data).split("\n");
      pending = lines.pop();
      for (const line of lines.filter((text) => text.trim())) {
        let answer;
        try {
          answer = JSON.parse(line);
        } catch {
          return finish(new Error(`The TV answered: ${line.trim()}`));
        }
        const { returnValue, statusValue, details } = answer;
        if (details?.state) console.log(`  ${details.state}`);
        if (returnValue === false || details?.errorCode !== undefined) return finish(new Error(`The TV refused the package: ${line.trim()}`));
        if (statusValue === 30) return finish();
      }
    });
    ssh.on("error", finish);
    ssh.on("close", () => finish(new Error("The TV ended the install without an answer")));
  });
}

try {
  const before = await installed();
  const { running } = await luna("luna://com.webos.applicationManager/running");
  // Replacing a running app would close it under whoever is watching.
  if (running.some((app) => app.id === id)) fail("The app is open on the TV. Close it there, then install again.");
  console.log(before ? `Replacing ${id} ${before.version} with ${version}` : `Installing ${id} ${version}`);
  try {
    await upload();
    await install();
  } finally {
    await promisify(execFile)("ssh", ["-T", ...SSH, tv, `rm -f '${remote}'`]);
  }
  const now = await installed();
  if (now?.version !== version) fail(`The TV lists ${now ? `version ${now.version}` : "no such app"} after the install.`);
  console.log(`Installed in ${now.folderPath}. It was not launched.`);
} catch (error) {
  fail(error.message);
}
