import { chromium, expect, test } from "@playwright/test";
import { resolve } from "node:path";

// Use Chromium's accessibility tree so the release can keep its ShadowRoot closed.
test("annotate a site, revisit, resolve and export only open feedback", async ({}, info) => {
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging"],
    viewport: { width: 1160, height: 740 },
  });
  const page = context.pages()[0]!;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    const browser = await context.browser()!.newBrowserCDPSession();
    const { id } = await browser.send("Extensions.loadUnpacked", { path: resolve("dist") });
    // loadUnpacked resolves before a fresh profile has registered the action listener.
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    await expect
      .poll(() => worker.evaluate(() => chrome.action.onClicked.hasListeners()))
      .toBe(true);
    const client = await context.newCDPSession(page);
    const action = async () => {
      const { targetInfos } = await browser.send("Target.getTargets", {
        filter: [{ type: "tab" }],
      });
      await browser.send("Extensions.triggerAction", { id, targetId: targetInfos[0]!.targetId });
    };
    const ax = async () => (await client.send("Accessibility.getFullAXTree")).nodes;
    const control = async (name: string) =>
      (await ax()).find((n) => n.name?.value === name && !n.ignored);
    async function click(name: string) {
      await expect.poll(() => control(name), { message: name }).toBeTruthy();
      const backendNodeId = (await control(name))!.backendDOMNodeId!;
      const {
        model: { border: b },
      } = await client.send("DOM.getBoxModel", { backendNodeId });
      await page.mouse.click((b[0]! + b[4]!) / 2, (b[1]! + b[5]!) / 2);
    }
    const host = page.locator("[data-pinpoint-root]");
    await context.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><style>body{margin:80px;font:20px system-ui;color:#202028}
      h1{font-size:58px;width:480px}a{color:#165}button{display:none!important}</style>
      <main><section><h1 id="hero">Summer hiking routes</h1><a href="/next">Plan your visit</a></section></main>`,
      }),
    );
    await page.goto("https://site.test/?token=PRIVATE");
    await action();
    await expect.poll(() => control("Select")).toBeTruthy();
    await page.mouse.click(150, 120);
    await expect.poll(() => control("Comment")).toBeTruthy();
    await page.keyboard.press("Alt+ArrowUp");
    await page.keyboard.press("Alt+ArrowDown");
    await page.keyboard.type("Reduce heading size");
    await page.screenshot({ path: info.outputPath("editor.png") });
    await page.keyboard.press("Enter");
    await expect.poll(() => control("Edit note 1")).toBeTruthy();
    await page.keyboard.press("b");
    await page.getByText("Plan your visit").click({ timeout: 3000 });
    await page.waitForURL("**/next");
    await action();
    await expect.poll(() => control("Area")).toBeTruthy();
    await page.keyboard.press("a");
    await page.mouse.move(90, 75);
    await page.mouse.down();
    await page.mouse.move(440, 240);
    await page.mouse.up();
    await expect.poll(() => control("Comment")).toBeTruthy();
    await page.keyboard.type("More whitespace");
    await click("Save feedback");
    await expect.poll(() => control("Edit note 2")).toBeTruthy();
    await page.keyboard.press("f");
    await click("Resolve note 1");
    await expect.poll(() => control("Reopen note 1")).toBeTruthy();
    await page.screenshot({ path: info.outputPath("review.png") });
    const download = page.waitForEvent("download", { timeout: 4000 });
    await click("Markdown");
    const report = await (await download).createReadStream().then((stream) => stream.toArray());
    const text = Buffer.concat(report).toString();
    expect(text).toContain("More whitespace");
    expect(text).not.toMatch(/Reduce heading size|PRIVATE/);
    await action();
    await expect(host).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await page.screenshot({ path: info.outputPath("last.png") }).catch(() => {});
    await context.close();
  }
});
