import { chromium, expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { resolve } from "node:path";

// Use Chromium's accessibility tree so the release can keep its ShadowRoot closed.
async function extension(
  run: (t: {
    page: Page;
    action: () => Promise<void>;
    click: (name: string) => Promise<void>;
    has: (name: string) => Promise<boolean>;
    disabled: (name: string) => Promise<boolean>;
  }) => Promise<void>,
) {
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
    const { id } = await browser.send("Extensions.loadUnpacked", {
      path: resolve(process.env.PINPOINT_BUILD ?? "dist"),
    });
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
    await run({
      page,
      action,
      click,
      has: async (name) => !!(await control(name)),
      disabled: async (name) =>
        !!(await control(name))?.properties?.some((p) => p.name === "disabled" && p.value.value),
    });
    expect(errors).toEqual([]);
  } finally {
    await page.screenshot({ path: test.info().outputPath("last.png") }).catch(() => {});
    await context.close();
  }
}

test("annotate a site, revisit, resolve and export only open feedback", async ({}, info) => {
  await extension(async ({ page, action, click, has: control }) => {
    const host = page.locator("[data-pinpoint-root]");
    await page.route("https://site.test/**", (route) =>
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
    expect(await control("Change target")).toBe(false);
    expect(await control("Target options")).toBe(false);
    await click("Target details");
    // Expanding the disclosure repositions the editor. Tab follows its focus order.
    await page.keyboard.press("Tab");
    await page.keyboard.type("Open the homepage");
    await page.keyboard.press("Tab");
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
    await expect.poll(() => control("Open the homepage")).toBe(true);
    await click("Resolve note 1");
    await expect.poll(() => control("Reopen note 1")).toBeTruthy();
    await page.screenshot({ path: info.outputPath("review.png") });
    const download = page.waitForEvent("download", { timeout: 4000 });
    await click("Markdown");
    const report = await (await download).createReadStream().then((stream) => stream.toArray());
    const text = Buffer.concat(report).toString();
    expect(text).toContain("More whitespace");
    expect(text).not.toMatch(/Reduce heading size|Open the homepage|PRIVATE/);
    await action();
    await expect(host).toHaveCount(0);
  });
});

test("keep the note title and context on one line in the editor and Review", async () => {
  await extension(async ({ page, action, has, click }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><section aria-label="Starts"><div style="width:140px;height:60px"></div></section>`,
      }),
    );
    await page.goto("https://site.test/");
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    const client = await page.context().newCDPSession(page);
    async function checkTitle() {
      const { nodes } = await client.send("Accessibility.getFullAXTree");
      async function textBox(name: string) {
        const node = nodes.find((n) => n.role?.value === "StaticText" && n.name?.value === name);
        const { model } = await client.send("DOM.getBoxModel", {
          backendNodeId: node!.backendDOMNodeId!,
        });
        return model.border;
      }
      const [title, context] = await Promise.all([textBox("Element"), textBox("Starts")]);
      expect(context[0]).toBeGreaterThan(title[2]!);
      expect(context[1]).toBeLessThan(title[5]!);
    }
    await page.mouse.click(55, 36);
    await expect.poll(() => has("Comment")).toBe(true);
    await checkTitle();
    await page.keyboard.type("Check position");
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Edit note 1")).toBe(true);
    await click("Review feedback");
    await expect.poll(() => has("Close review")).toBe(true);
    await checkTitle();
  });
});

test("type a live note over a focus-trapped sheet without editing the site", async () => {
  await extension(async ({ page, action, click, has }) => {
    // Model React Aria's focus containment and its exception for top-layer UI.
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <section role="dialog" aria-modal="true" aria-label="New coupon">
            <button style="position:fixed;top:40px;right:40px;width:100px;height:40px">Expand</button>
            <input aria-label="Amount" value="25">
          </section>
          <script>
            const sheet = document.querySelector('section');
            const field = document.querySelector('input');
            document.addEventListener('focusin', e => {
              if (!sheet.contains(e.target) && !e.target.closest('[data-react-aria-top-layer]'))
                field.focus();
            });
            field.focus();
          </script>`,
      }),
    );
    await page.goto("https://site.test/coupons");
    const field = page.getByLabel("Amount");
    await expect(field).toBeFocused();
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    await page.mouse.click(1070, 60);
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Move ");
    await click("Comment");
    await page.keyboard.type("this button");
    await expect(field).toHaveValue("25", { timeout: 500 });
    await page.keyboard.press("Enter");
    await click("Edit note 1");
    await page.keyboard.press("Escape");
    await click("Review feedback");
    await expect.poll(() => has("Move this button")).toBe(true);
    expect(await has("Preview")).toBe(false);
    await click("Close review");
    await click("Browse");
    await field.click({ timeout: 2000 });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("25");
  });
});

test("save a dialog note on the current route after in-app navigation", async () => {
  await extension(async ({ page, action, click, has, disabled }) => {
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <button onclick="history.pushState({}, '', '/coupons/42?token=PRIVATE#send'); document.querySelector('section').hidden=false">Invite</button>
          <section role="dialog" aria-labelledby="heading" hidden
            style="position:fixed;left:250px;top:180px;padding:30px;width:400px;height:250px">
            <h2 id="heading">Send invitations?</h2><button>Confirm</button>
          </section>`,
      }),
    );
    await page.goto("https://site.test/coupons");
    await action();
    await click("Browse");
    await page.getByText("Invite", { exact: true }).click();
    await click("Select");
    await page.mouse.click(260, 190);
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Group the invitation details");
    await page.keyboard.press("Enter");
    await click("Edit note 1");
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.press("End");
    await page.keyboard.type(" by category");
    await page.evaluate(() => history.replaceState({}, "", "/coupons/43"));
    await expect.poll(() => has("/coupons/42")).toBe(true);
    expect(await disabled("Save feedback")).toBe(true);
    expect(await disabled("Pick another target")).toBe(true);
    expect(await has("Return to page")).toBe(false);
    expect(await has("Pick a target here")).toBe(false);
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Copy draft")).toBe(true);
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await click("Copy draft");
    await expect.poll(() => has("Draft copied.")).toBe(true);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Group the invitation details by category",
    );
    await page.evaluate(() => history.replaceState({}, "", "/coupons/42"));
    await expect.poll(() => has("Copy draft")).toBe(false);
    expect(await disabled("Save feedback")).toBe(false);
    await click("Save feedback");
    await expect.poll(() => has("Edit note 1")).toBe(true);
    await click("Review feedback");
    const pending = page.waitForEvent("download");
    await click("JSON");
    const text = Buffer.concat(
      await (await (await pending).createReadStream()).toArray(),
    ).toString();
    expect(JSON.parse(text)).toMatchObject([
      {
        url: "https://site.test/coupons/42",
        comment: "Group the invitation details by category",
        target: { identity: { role: "dialog", name: "Send invitations?" } },
      },
    ]);
    expect(text).not.toContain("PRIVATE");
  });
});

test("return to an open draft through same-document history and keep pins on their paths", async () => {
  await extension(async ({ page, action, click, has }) => {
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><button style="width:140px;height:60px">Orders</button>`,
      }),
    );
    await page.goto("https://site.test/");
    await page.evaluate(() => history.pushState({}, "", "/orders?secret#recent"));
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    await page.mouse.click(60, 35);
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Move orders");
    await page.evaluate(() => history.pushState({}, "", "/orders/1"));
    await expect.poll(() => has("Return to page")).toBe(true);
    await page.keyboard.press("Enter");
    await click("Return to page");
    await expect(page).toHaveURL("https://site.test/orders?secret#recent");
    await expect.poll(() => has("Return to page")).toBe(false);
    await page.evaluate(() => history.replaceState({}, "", "/orders?sort=asc#list"));
    await click("Save feedback");
    await expect.poll(() => has("Edit note 1")).toBe(true);
    await page.goForward();
    await expect.poll(() => has("Edit note 1")).toBe(false);
    await page.goBack();
    await click("Edit note 1");
    await click("Pick another target");
    await click("Browse page");
    await page.evaluate(() => history.pushState({}, "", "/settings"));
    await expect.poll(() => has("Return to page")).toBe(true);
    expect(await has("Pick a target here")).toBe(false);
    await page.goBack();
    await expect.poll(() => has("Return to page")).toBe(false);
    await click("Save feedback");
    await click("Review feedback");
    await expect.poll(() => has("Move orders")).toBe(true);
    expect(await has("Resolve note 2")).toBe(false);
  });
});

test("explicitly pick a fresh target on a sibling route without losing draft text or steps", async ({}, info) => {
  await extension(async ({ page, action, click, has }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><button style="width:140px;height:60px">First</button>`,
      }),
    );
    await page.goto("https://site.test/orders/1?secret#hidden");
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    await page.mouse.click(60, 35);
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Move this action");
    await click("Target details");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Open an order");
    await page.evaluate(() => {
      history.pushState({}, "", "/orders/2?token=PRIVATE");
      document.querySelector("button")!.textContent = "Second";
    });
    await expect.poll(() => has("Pick a target here")).toBe(true);
    await page.screenshot({ path: info.outputPath("draft-recovery.png") });
    await click("Pick a target here");
    await page.keyboard.press("Escape");
    await click("Pick a target here");
    await page.mouse.click(60, 35);
    await expect.poll(() => has("Second")).toBe(true);
    await click("Save feedback");
    await click("Review feedback");
    const pending = page.waitForEvent("download");
    await click("JSON");
    const text = Buffer.concat(
      await (await (await pending).createReadStream()).toArray(),
    ).toString();
    expect(JSON.parse(text)).toMatchObject([
      {
        url: "https://site.test/orders/2",
        comment: "Move this action",
        steps: "Open an order",
        target: { identity: { name: "Second" } },
      },
    ]);
    expect(text).not.toMatch(/secret|hidden|PRIVATE|First/);
  });
});

test("pause frozen feedback while the live page is on another path", async () => {
  await extension(async ({ page, action, click, has }) => {
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><button style="width:140px;height:60px">Shipping</button>`,
      }),
    );
    await page.goto("https://site.test/orders");
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    await page.keyboard.press("Alt+Shift+z");
    await expect.poll(() => has("Resume")).toBe(true);
    await page.mouse.click(60, 35);
    await expect.poll(() => has("Captured view of Shipping")).toBe(true);
    await page.keyboard.type("Clarify shipping");
    await page.evaluate(() => history.pushState({}, "", "/orders/1"));
    await expect.poll(() => has("Return to page")).toBe(true);
    expect(await has("Pick a target here")).toBe(false);
    await page.keyboard.press("Enter");
    await click("Return to page");
    await expect.poll(() => has("Return to page")).toBe(false);
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Edit note 1")).toBe(true);
    await page.goForward();
    await expect.poll(() => has("Return to the captured page or resume browsing.")).toBe(true);
    expect(await has("Edit note 1")).toBe(false);
    await click("Resume");
    await click("Review feedback");
    await expect.poll(() => has("Clarify shipping")).toBe(true);
    expect(await has("Resolve note 2")).toBe(false);
  });
});

test("names sheet controls in the report and retargets a missing note without losing the draft", async () => {
  await extension(async ({ page, action, click, has }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><main>
          <button id="open" aria-controls="coupon-sheet" aria-expanded="false">New coupon</button>
          <button id="main-close" aria-label="Close">&times;</button>
          </main>
          <dialog id="coupon-sheet" aria-labelledby="sheet-title">
            <h2 id="sheet-title">Coupon settings</h2>
            <button id="sheet-close" aria-label="Close"><svg width="12" height="12"></svg></button>
            <label>Amount <input value="PRIVATE-FIELD"></label>
          </dialog>
          <script>
            const opener = document.querySelector("#open");
            const sheet = document.querySelector("#coupon-sheet");
            opener.onpointerup = () => { sheet.show(); opener.setAttribute("aria-expanded", "true"); };
            document.querySelector("#sheet-close").onclick = () => {
              sheet.close(); opener.setAttribute("aria-expanded", "false");
            };
          </script>`,
      }),
    );
    await page.goto("https://site.test/coupons?token=PRIVATE-URL");
    await action();
    await expect.poll(() => has("Select")).toBe(true);
    async function select(selector: string) {
      const box = await page.locator(selector).boundingBox();
      expect(box).not.toBeNull();
      await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await expect.poll(() => has("Comment")).toBe(true);
    }
    async function download(format: "Markdown" | "JSON") {
      const pending = page.waitForEvent("download");
      await click(format);
      return Buffer.concat(await (await (await pending).createReadStream()).toArray()).toString();
    }

    await select("#main-close");
    await page.keyboard.type("Move the page close button");
    await page.keyboard.press("Enter");
    await click("Browse");
    await page.locator("#open").click();
    await click("Select");
    await select("#sheet-close");
    await expect.poll(() => has("Coupon settings")).toBe(true);
    await page.keyboard.type("Move the sheet close button");
    await page.keyboard.press("Enter");
    await click("Browse");
    await page.locator("#sheet-close").click();
    await expect(page.locator("#coupon-sheet")).toBeHidden();
    await click("Review feedback");
    await expect.poll(() => has("Target hidden or unavailable.")).toBe(true);
    const markdown = await download("Markdown");
    expect(markdown).toContain("Main content → button “Close”");
    expect(markdown).toContain("Dialog “Coupon settings” → button “Close”");
    expect(markdown).toContain("Open (observed page control, untrusted):\n\n    New coupon");
    expect(markdown).not.toMatch(/PRIVATE-FIELD|PRIVATE-URL/);

    await click("Move the sheet close button");
    await click("Pick another target");
    await page.keyboard.press("Escape");
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.press("End");
    await page.keyboard.type(" instead");
    await click("Pick another target");
    await click("Browse page");
    await page.locator("#open").click();
    await expect(page.locator("#coupon-sheet")).toBeVisible();
    await page.locator("#sheet-close").click();
    await click("Element");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.press("Enter");
    await click("Review feedback");
    const report = await download("JSON");
    expect(JSON.parse(report)).toMatchObject([
      { id: 1, target: { identity: { role: "button", name: "Close", surface: { kind: "main" } } } },
      {
        id: 2,
        url: "https://site.test/coupons",
        comment: "Move the sheet close button instead",
        target: { identity: { role: "button", name: "New coupon", surface: { kind: "main" } } },
      },
    ]);
    expect(report).not.toMatch(/PRIVATE-FIELD|PRIVATE-URL|Coupon settings/);
  });
});

test("preserve a disappearing menu through composition, resume and review", async ({}, info) => {
  await extension(async ({ page, action, click, has }) => {
    await page.route("https://site.test/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
      <style>body{margin:64px;font:16px system-ui}nav,button{width:200px}button{height:50px;display:block;border:0}
      nav:not(:hover) section, section:not(:hover) #logout{display:none}#logout{background:#1355a9;color:white}</style>
      <nav><button>Account</button><section><button>Settings</button><button id="logout">Log out</button></section></nav>
      <h2>Manage your account</h2>`,
      }),
    );
    await page.goto("https://site.test/settings");
    await action();
    await click("Browse");
    const hover = async () => {
      await page.mouse.move(100, 80);
      await page.mouse.move(100, 130);
      await expect(page.locator("#logout")).toBeVisible();
      await page.mouse.move(100, 175);
      await expect(page.locator("#logout")).toBeVisible();
    };
    const blue = async () => {
      const rgb = await sharp(await page.screenshot())
        .extract({ left: 78, top: 177, width: 1, height: 1 })
        .removeAlpha()
        .raw()
        .toBuffer();
      // The pink selection wash can tint the original blue by a few levels.
      expect(Math.max(...[19, 85, 169].map((v, i) => Math.abs(rgb[i]! - v)))).toBeLessThan(12);
    };
    await hover();
    await page.keyboard.press("Alt+Shift+q");
    await expect.poll(() => has("Comment")).toBe(true);
    await expect(page.locator("#logout")).toBeHidden();
    await blue();
    await page.keyboard.type("Increase the padding");
    await click("Steps to reproduce");
    await page.keyboard.type("Open Account");
    await click("Keep this crop locally · excluded from exports");
    await page.screenshot({ path: info.outputPath("quick.png") });
    await click("Save feedback");
    await expect.poll(() => has("Freeze visible tab")).toBe(true);
    await hover();
    await page.keyboard.press("Alt+Shift+z");
    await expect.poll(() => has("Resume")).toBe(true);
    await page.locator("section").evaluate((el) => el.remove());
    await blue();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Captured view of Log out")).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(() => has("Resume")).toBe(true);
    await page.mouse.click(100, 175);
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Adjust button color");
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Edit note 2")).toBe(true);
    await click("Area");
    await page.mouse.move(65, 118);
    await page.mouse.down();
    await page.mouse.move(260, 215);
    await page.mouse.up();
    await expect.poll(() => has("Comment")).toBe(true);
    await page.keyboard.type("Align both items");
    await page.keyboard.press("Enter");
    await expect.poll(() => has("Edit note 3")).toBe(true);
    await click("Resume");
    await page.reload();
    await action();
    await click("Review feedback");
    await expect.poll(() => has("Resolve note 3")).toBe(true);
    expect(await has("Edit note 1")).toBe(false);
    expect(await has("Edit note 2")).toBe(false);
    expect(await has("Edit note 3")).toBe(false);
    expect(await has("Target hidden or unavailable.")).toBe(true);
    expect(await has("Captured area only. No live target.")).toBe(true);
    await click("Preview");
    await expect.poll(() => has("Captured Log out for note 1")).toBe(true);
    await page.screenshot({ path: info.outputPath("preview.png") });
    const downloading = page.waitForEvent("download");
    await click("JSON");
    const report = Buffer.concat(
      await (await (await downloading).createReadStream()).toArray(),
    ).toString();
    expect(report).not.toContain("data:image");
    expect(JSON.parse(report)).toMatchObject([
      {
        target: { excerpt: "Log out", identity: { name: "Log out" } },
        moment: { method: "quick", steps: "Open Account" },
      },
      {
        target: { excerpt: "Log out", identity: { name: "Log out" } },
        moment: { method: "freeze" },
      },
      { target: { type: "area" }, moment: { method: "freeze" } },
    ]);
    await click("Increase the padding");
    await click("Pick another target");
    const heading = (await page.locator("h2").boundingBox())!;
    await page.mouse.click(heading.x + 70, heading.y + heading.height / 2);
    await expect.poll(() => has("Saving a new target removes the old local preview.")).toBe(true);
    await click("Save feedback");
    await expect.poll(() => has("Comment")).toBe(false);
    await click("Review feedback");
    await expect.poll(() => has("Resolve note 1")).toBe(true);
    expect(await has("Preview")).toBe(false);
    expect(await has("Open Account")).toBe(true);
    await click("Close review");
    await page.locator("section").evaluate((el) => (el.style.display = "block"));
    await page.locator("#logout").evaluate((el) => (el.style.display = "block"));
    await expect.poll(() => has("Edit note 2")).toBe(true);
    await page.locator("#logout").evaluate((el) => (el.textContent = "Delete account"));
    await expect.poll(() => has("Edit note 2")).toBe(false);
  });
});

test("freeze keeps small, deep and partly covered targets on a long page", async () => {
  await extension(async ({ page, action, click, has }) => {
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <style>
            body { margin:0 } i { display:block; height:2px }
            main { position:relative; height:100vh }
            button { position:absolute; left:20px; top:24px; width:200px; height:42px }
            #front { left:80px; width:90px; z-index:1 }
            #deep { top:100px }
            section { position:absolute; top:200px; display:grid; grid-template-columns:repeat(30, 30px) }
            span { height:20px }
          </style>
          <aside aria-hidden="true">${"<i></i>".repeat(6500)}</aside>
          <main>
            <button id="front">Front</button><button>Behind</button>
            ${"<div>".repeat(40)}<button id="deep">Nested</button>${"</div>".repeat(40)}
            <section>${Array.from({ length: 600 }, (_, i) => `<span>${i}</span>`).join("")}</section>
          </main>`,
      }),
    );
    await page.goto("https://site.test/long");
    await page.locator("main").evaluate((el) => el.scrollIntoView());
    await action();
    await click("Browse");
    await page.keyboard.press("Alt+Shift+z");
    await expect.poll(() => has("Resume")).toBe(true);
    await page.locator("main").evaluate((el) => el.remove());
    for (const [x, y, name] of [
      [885, 590, "599"],
      [15, 210, "0"],
      [120, 120, "Nested"],
      [45, 40, "Behind"],
      [120, 40, "Front"],
    ] as const) {
      await page.mouse.click(x, y);
      await expect.poll(() => has(`Captured view of ${name}`)).toBe(true);
      await page.keyboard.press("Escape");
      await expect.poll(() => has("Resume")).toBe(true);
    }
  });
});

for (const mode of ["Select", "Area"]) {
  test(`capture shortcuts work in ${mode} without switching to Browse`, async () => {
    await extension(async ({ page, action, click, has }) => {
      await page.route("https://site.test/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><button style="width:160px;height:60px;border:0;background:#1355a9">Shipping</button>`,
        }),
      );
      await page.goto("https://site.test/");
      await action();
      await expect.poll(() => has("Select")).toBe(true);
      if (mode === "Select") await page.evaluate(() => history.replaceState({}, "", "/shipping"));
      if (mode === "Area") await click(mode);
      await page.mouse.move(70, 35);
      await page.keyboard.press("Alt+Shift+z");
      await expect.poll(() => has("Resume")).toBe(true);
      // Move off the button before checking the captured left edge for a baked-in outline.
      await page.mouse.move(200, 100);
      const edge = await sharp(await page.screenshot())
        .extract({ left: 8, top: 30, width: 1, height: 1 })
        .removeAlpha()
        .raw()
        .toBuffer();
      expect([...edge]).toEqual([19, 85, 169]);
      await page.mouse.click(70, 35);
      await expect.poll(() => has("Captured view of Shipping")).toBe(true);
      await page.keyboard.press("Escape");
      await click("Resume");
      await click(mode);
      await page.mouse.move(70, 35);
      await page.keyboard.press("Alt+Shift+q");
      await expect.poll(() => has("Captured view of Shipping")).toBe(true);
      await page.keyboard.press("Escape");
      await expect.poll(() => has("Freeze visible tab")).toBe(true);
    });
  });
}

test("quick capture preserves focus-dependent content and restores keyboard focus", async () => {
  await extension(async ({ page, action, click, has }) => {
    await page.setViewportSize({ width: 390, height: 760 });
    await page.route("https://site.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `
      <label>Destination <input></label>
      <script>
        const field=document.querySelector('input');
        field.onfocus=()=>field.insertAdjacentHTML("afterend","<p>Paris</p>");
        field.onblur=()=>document.querySelector("p")?.remove();
      </script>`,
      }),
    );
    await page.goto("https://site.test/");
    await action();
    await click("Browse");
    const field = page.getByLabel("Destination");
    await field.focus();
    await page.keyboard.type("private");
    await expect(field).toHaveValue("private");
    await page.keyboard.press("Alt+Shift+q");
    await expect.poll(() => has("Comment")).toBe(true);
    await expect(page.locator("p")).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("focus.png") });
    await page.keyboard.press("Escape");
    await expect.poll(() => has("Freeze visible tab")).toBe(true);
    await expect(field).toBeFocused();
    await expect(page.locator("p")).toHaveText("Paris");
  });
});
