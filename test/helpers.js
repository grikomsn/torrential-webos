import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright-core";

const LAUNCHER = new URL("../app/index.html", import.meta.url).href;
const USER_SCRIPT = readFileSync(new URL("../app/webOSUserScripts/userScript.js", import.meta.url), "utf8");
// Renovate keeps this current, so the tests say when a new torrential breaks the app.
const ENGINE = "ghcr.io/nexxeln/torrential:0.7.1";
const USER_AGENT =
  "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 WebAppManager";

/** Set CHROME_PATH to test in another Chromium, such as the version a TV runs. */
export function launchBrowser() {
  const { CHROME_PATH } = process.env;
  return chromium.launch({
    ...(CHROME_PATH ? { executablePath: CHROME_PATH } : { channel: "chrome" }),
    // At 127.0.0.1 Chrome sends Sec-Fetch-Site, which it does not over plain HTTP to a LAN address.
    args: ["--host-resolver-rules=MAP tv.test 127.0.0.1, MAP other.test 127.0.0.1"],
  });
}

/** One TV: its storage and cookies last across launches of the app. `storageState` starts it with another's cookies. */
export async function createTv(browser, storageState) {
  const context = await browser.newContext({ storageState, userAgent: USER_AGENT, viewport: { width: 1920, height: 1080 }, screen: { width: 1920, height: 1080 } });
  // A desktop browser does not let a page close a window it did not open, so count the tries.
  let exits = 0;
  await context.exposeFunction("countExit", () => void exits++);
  await context.addInitScript("window.close = () => window.countExit();");
  await context.addInitScript(USER_SCRIPT);

  return {
    context,
    exits: () => exits,
    /** A new page has an empty sessionStorage, like a new launch. */
    async launch() {
      const page = await context.newPage();
      page.visited = [];
      page.on("framenavigated", (frame) => frame === page.mainFrame() && page.visited.push(new URL(frame.url()).pathname));
      await page.goto(LAUNCHER);
      return page;
    },
  };
}

export async function pressBack(page, { repeat = false } = {}) {
  page.cdp ??= await page.context().newCDPSession(page);
  const key = { key: "GoBack", windowsVirtualKeyCode: 461, nativeVirtualKeyCode: 461 };
  await page.cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", autoRepeat: repeat, ...key });
  await page.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/** Types a server address with the remote's keys. */
export async function enterAddress(page, address) {
  await page.locator("#address").fill("");
  await page.keyboard.type(address);
  await page.keyboard.press("Enter");
}

export const focused = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" });

/** A throwaway torrential engine in a container. */
export async function startEngine() {
  const name = `torrential-webos-test-${randomBytes(4).toString("hex")}`;
  docker("run", "-d", "--rm", "--name", name, "-p", "127.0.0.1:0:47919", ENGINE);
  const port = Number(docker("port", name, "47919").trim().split(":").pop());
  for (let tries = 0; ; tries++) {
    try {
      await fetch(`http://127.0.0.1:${port}/.well-known/torrential`);
      break;
    } catch (error) {
      if (tries === 100) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  const devices = (...args) => JSON.parse(docker("exec", name, "torrential", "devices", ...args, "--json"));
  return {
    port,
    pairingCode: () => devices("add").offer.code,
    removeDevices: () => devices().devices.forEach((device) => devices("remove", device.id)),
    stop: () => docker("stop", "-t", "1", name),
  };
}

/** A web server that is not torrential. */
export async function startStranger(html) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ url: request.url, headers: request.headers });
    response.setHeader("Content-Type", "text/html").end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { port: server.address().port, requests, stop: () => (server.closeAllConnections(), server.close()) };
}

/** A port that nothing listens on. */
export async function closedPort() {
  const server = await startStranger("");
  server.stop();
  return server.port;
}

