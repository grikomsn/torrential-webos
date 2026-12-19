import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { closedPort, createTv, enterAddress, focused, launchBrowser, pressBack, startStranger } from "./helpers.js";

let browser;

before(async () => {
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
});

const savedAddress = (page) => page.evaluate(() => localStorage.getItem("torrential-webos:address"));
const message = (page) => page.locator("#message").textContent();

// Most of these wait for the launcher's pause or timeout, so they wait together.
describe("launcher", { concurrency: 5 }, () => {
  test("the first launch asks for an address, with the field ready to type in", async () => {
    const page = await (await createTv(browser)).launch();
    assert.equal(await page.locator("#form").isVisible(), true);
    assert.equal(await page.locator("#opening").isVisible(), false);
    assert.equal(await focused(page), "address");
  });

  test("what is typed becomes an http address on port 47919 unless it names another", async () => {
    const page = await (await createTv(browser)).launch();
    const asked = [];
    await page.route(/^http:/, (route) => (asked.push(route.request().url()), route.abort()));
    for (const [typed, origin] of [
      ["192.0.2.10", "http://192.0.2.10:47919"],
      [" 192.0.2.10 ", "http://192.0.2.10:47919"],
      ["192.0.2.10:8080", "http://192.0.2.10:8080"],
      ["HTTP://192.0.2.10:8080/downloads", "http://192.0.2.10:8080"],
      ["nas.local", "http://nas.local:47919"],
      ["[2001:db8::1]", "http://[2001:db8::1]:47919"],
    ]) {
      await enterAddress(page, typed);
      await page.waitForFunction(() => /No answer/.test(document.querySelector("#message").textContent));
      assert.equal(asked.pop(), `${origin}/.well-known/torrential`, typed);
    }
    for (const typed of ["", "192.0.2", "192.0.2.300", "192.0.2.10:99999", "192.0.2.10:", "ftp://192.0.2.10", "a b@c", "https://192.0.2.10"]) {
      await enterAddress(page, typed);
      assert.match(await message(page), /^(Enter the address|That is not|https addresses)/, typed);
      assert.equal(await focused(page), "address");
    }
    assert.deepEqual(asked, []);
    assert.equal(await savedAddress(page), null);
  });

  test("a server that does not answer is named, is not saved, and can be tried again", async () => {
    const dead = await closedPort();
    const page = await (await createTv(browser)).launch();
    await enterAddress(page, `tv.test:${dead}`);
    await page.waitForFunction(() => document.activeElement.id === "connect");
    assert.match(await message(page), new RegExp(`^No answer from http://tv.test:${dead}\\. Check the address`));
    assert.equal(await savedAddress(page), null);
    await page.keyboard.press("ArrowUp");
    assert.equal(await focused(page), "address");
    await page.keyboard.press("ArrowDown");
    assert.equal(await focused(page), "connect");
  });

  test("a server that accepts and never answers times out", async () => {
    const page = await (await createTv(browser)).launch();
    await page.route(/^http:/, () => {});
    await enterAddress(page, "192.0.2.10");
    assert.match(await message(page), /^Looking for/);
    await page.waitForFunction(() => /No answer/.test(document.querySelector("#message").textContent), null, { timeout: 12_000 });
  });

  test("the check carries no Origin, which torrential refuses", async (t) => {
    const stranger = await startStranger("<title>A router</title><input id=code>");
    t.after(stranger.stop);
    const page = await (await createTv(browser)).launch();
    await enterAddress(page, `tv.test:${stranger.port}`);
    await page.waitForURL(/tv\.test/);
    const hello = stranger.requests.find((request) => request.url === "/.well-known/torrential");
    assert.equal(hello.headers.origin, undefined);
  });

  test("a saved address opens by itself, and OK changes it first", async (t) => {
    const stranger = await startStranger("<title>A router</title><input id=code>");
    t.after(stranger.stop);
    const tv = await createTv(browser);
    await enterAddress(await tv.launch(), `tv.test:${stranger.port}`);
    await tv.context.pages()[0].waitForURL(/tv\.test/);

    const second = await tv.launch();
    assert.equal(await second.locator("#opening-address").textContent(), `http://tv.test:${stranger.port}`);
    await second.waitForURL(/tv\.test/);

    const third = await tv.launch();
    assert.equal(await focused(third), "change");
    await third.keyboard.press("Enter");
    assert.equal(await third.locator("#address").inputValue(), `tv.test:${stranger.port}`);
    await third.waitForTimeout(3000);
    assert.match(third.url(), /^file:/, "the launch it interrupted does not go on");
    await enterAddress(third, `other.test:${stranger.port}`);
    await third.waitForURL(/other\.test/);

    const fourth = await tv.launch();
    await fourth.waitForURL(/other\.test/);
  });

  test("a saved server that is down shows the error and keeps the address", async () => {
    const tv = await createTv(browser);
    const server = await startStranger("");
    const first = await tv.launch();
    await enterAddress(first, `tv.test:${server.port}`);
    await first.waitForURL(/tv\.test/);
    server.stop();

    const page = await tv.launch();
    await page.waitForFunction(() => document.activeElement.id === "connect");
    assert.match(await message(page), /^No answer from/);
    assert.equal(await page.locator("#address").inputValue(), `tv.test:${server.port}`);
    assert.equal(await savedAddress(page), `http://tv.test:${server.port}`);
  });

  test("Back leaves the field first, then the app", async () => {
    const tv = await createTv(browser);
    const page = await tv.launch();
    await pressBack(page);
    assert.equal(await focused(page), "connect");
    assert.equal(tv.exits(), 0);
    await pressBack(page, { repeat: true });
    assert.equal(tv.exits(), 0);
    await pressBack(page);
    assert.equal(tv.exits(), 1);
  });

  test("the injected script leaves a page that is not torrential alone", async (t) => {
    const stranger = await startStranger("<title>A router</title><input id=code>");
    t.after(stranger.stop);
    const tv = await createTv(browser);
    const page = await tv.context.newPage();
    await page.goto(`http://tv.test:${stranger.port}/pair`);
    await page.evaluate(() => document.activeElement.blur());
    await pressBack(page);
    await page.keyboard.press("ArrowDown");
    assert.equal(tv.exits(), 0);
    assert.equal(await focused(page), "BODY");
    assert.deepEqual(stranger.requests.map((request) => request.url).filter((url) => url !== "/favicon.ico"), ["/pair"]);
  });
});
