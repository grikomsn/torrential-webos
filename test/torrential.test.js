import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createTv, enterAddress, focused, launchBrowser, pressBack, startEngine } from "./helpers.js";

let browser, engine, paired;

before(async () => {
  // One at a time, so that when the second fails, `after` still stops the first.
  engine = await startEngine();
  browser = await launchBrowser();
  const tv = await createTv(browser);
  const page = await tv.context.newPage();
  await page.goto(`${home()}pair#${engine.pairingCode()}`);
  await atHome(page);
  paired = await tv.context.storageState();
});
after(async () => {
  await browser?.close();
  engine?.stop();
});

/** Long enough for a redirect loop to show itself. */
const settle = (page) => page.waitForTimeout(1500);
const home = () => `http://tv.test:${engine.port}/`;

const atHome = (page) => page.locator("html[data-tv]").waitFor({ state: "attached" });

async function pairedTv() {
  const tv = await createTv(browser, paired);
  const page = await tv.launch();
  await enterAddress(page, `tv.test:${engine.port}`);
  await atHome(page);
  return { tv, page };
}

describe("torrential", { concurrency: 5 }, () => {
  test("first launch, pairing, and launches after it", async () => {
    const tv = await createTv(browser);
    const page = await tv.launch();
    await enterAddress(page, `tv.test:${engine.port}`);
    await page.waitForURL(/\/pair$/);
    await settle(page);
    await page.keyboard.type(engine.pairingCode());
    await page.keyboard.press("Enter");
    await atHome(page);
    assert.deepEqual(page.visited.slice(1), ["/pair", "/pair", "/"], "one try at / before pairing");

    const again = await tv.launch();
    await atHome(again);
    await settle(again);
    assert.equal(again.url(), home());
    assert.deepEqual(again.visited.slice(1), ["/pair", "/"]);
  });

  test("a TV that is not paired stays on the pairing page at every launch", async () => {
    const tv = await createTv(browser);
    const first = await tv.launch();
    await enterAddress(first, `tv.test:${engine.port}`);
    await first.waitForURL(/\/pair$/);
    await settle(first);
    assert.deepEqual(first.visited.slice(1), ["/pair", "/pair"]);

    const second = await tv.launch();
    await second.waitForURL(/\/pair$/);
    await settle(second);
    assert.deepEqual(second.visited.slice(1), ["/pair", "/pair"]);
    await second.reload();
    await settle(second);
    assert.equal(new URL(second.url()).pathname, "/pair");
  });

  test("a pairing link keeps its code", async () => {
    const page = await (await createTv(browser)).context.newPage();
    const asked = [];
    // Answered here, because a new code from the engine would cancel the one another test is typing.
    await page.route("**/api/pair", (route) => (asked.push(route.request().postDataJSON()), route.fulfill({ status: 400, json: { error: { message: "no" } } })));
    await page.goto(`${home()}pair#123456`);
    await settle(page);
    assert.deepEqual(asked, [{ code: "123456" }]);
    assert.equal(new URL(page.url()).pathname, "/pair");
  });

  test("another server asks for its own pairing", async () => {
    const { tv } = await pairedTv();
    const page = await tv.launch();
    await page.keyboard.press("Enter");
    await enterAddress(page, `other.test:${engine.port}`);
    await page.waitForURL(/other\.test:\d+\/pair$/);
    await settle(page);
    assert.deepEqual(page.visited.slice(1), ["/pair", "/pair"]);
  });

  test("Back on the pairing page leaves the code field, then the app, and an arrow returns to the field", async () => {
    const tv = await createTv(browser);
    const page = await tv.launch();
    await enterAddress(page, `tv.test:${engine.port}`);
    await page.waitForURL(/\/pair$/);
    await settle(page);
    assert.equal(await focused(page), "code");
    await pressBack(page);
    assert.equal(await focused(page), "BODY");
    await page.keyboard.press("ArrowDown");
    assert.equal(await focused(page), "code");
    assert.equal(tv.exits(), 0);
    await pressBack(page);
    await pressBack(page);
    assert.equal(tv.exits(), 1);
  });

  test("Back on the home page exits", async () => {
    const { tv, page } = await pairedTv();
    await page.evaluate(() => document.activeElement.blur());
    await pressBack(page, { repeat: true });
    assert.equal(tv.exits(), 0, "a Back still held from another page");
    await pressBack(page);
    assert.equal(tv.exits(), 1);
  });

  test("Back in a search clears it before it exits", async () => {
    const { tv, page } = await pairedTv();
    const field = page.locator("input[type=search]");
    await field.focus();
    await page.keyboard.type("big buck bunny");
    await page.waitForURL(/\?q=big/);
    await pressBack(page);
    assert.equal(await focused(page), "BODY", "first out of the field");
    assert.match(page.url(), /\?q=big/);
    await pressBack(page);
    assert.equal(page.url(), home(), "then out of the search");
    assert.equal(tv.exits(), 0);
    await page.evaluate(() => document.activeElement.blur());
    await pressBack(page);
    assert.equal(tv.exits(), 1);
  });

  test("Back in the empty search field leaves the field", async () => {
    const { tv, page } = await pairedTv();
    await page.locator("input[type=search]").focus();
    await pressBack(page);
    assert.equal(await focused(page), "BODY");
    assert.equal(tv.exits(), 0);
  });

  test("Back on other pages and in the player goes back, not out", async () => {
    const { tv, page } = await pairedTv();
    await page.locator("nav a[href='/downloads']").click();
    await page.waitForURL(/\/downloads$/);
    await pressBack(page);
    await page.waitForURL(home());
    for (const path of ["downloads", "torrents", "no-such-page", `watch/${"0".repeat(40)}`]) {
      await page.goto(home() + path);
      await atHome(page);
      for (let presses = 0; page.url() !== home() && presses < 3; presses++) {
        await pressBack(page);
        await page.waitForTimeout(300);
      }
      assert.equal(page.url(), home(), path);
      assert.equal(tv.exits(), 0, path);
    }
  });

  test("Back with a dialog open on the home page is left to the dialog", async () => {
    const { tv, page } = await pairedTv();
    await page.evaluate(() => {
      document.activeElement.blur();
      document.body.insertAdjacentHTML("beforeend", "<div data-overlay></div>");
    });
    await pressBack(page);
    assert.equal(tv.exits(), 0);
  });
});
