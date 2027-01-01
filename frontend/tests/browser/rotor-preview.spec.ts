import assert from "node:assert/strict";
import { expect, test, type Page } from "@playwright/test";

test.use({
  launchOptions: {
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
});

function rendererRequests(page: Page) {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      scripts.push(response.text().catch(() => ""));
    }
  });
  return async () =>
    (await Promise.all(scripts)).some((source) =>
      source.includes("Error creating WebGL context"),
    );
}

const photo = ".storefront-hero-media img";
const canvas = ".storefront-hero-media canvas";

test("narrow home keeps the photo and skips the renderer request", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "390px");
  const loadedRenderer = rendererRequests(page);
  await page.goto("/");
  await expect(page.locator(photo)).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "View 3D rotor" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("heading", { name: "Select your vehicle" }),
  ).toBeVisible();
  expect(await loadedRenderer()).toBe(false);
});

test("desktop fetches 3D on request and draws only while needed", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "1440px");
  const loadedRenderer = rendererRequests(page);
  await page.addInitScript(() => {
    let draws = 0;
    Object.defineProperty(window, "rotorDraws", { get: () => draws });
    const original = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      draws++;
      return original.apply(this, args);
    };
  });
  const draws = () =>
    page.evaluate(() => Number(Reflect.get(window, "rotorDraws")));

  await page.goto("/");
  const toggle = page.getByRole("button", { name: "View 3D rotor" });
  await expect(toggle).toBeVisible();
  await expect(page.locator(photo)).toBeVisible();
  expect(await loadedRenderer()).toBe(false);
  expect(await draws()).toBe(0);
  const heroSize = await page.locator(".storefront-hero").boundingBox();
  const buttonBounds = await toggle.boundingBox();
  const fitmentBounds = await page.locator(".home-fitment").boundingBox();
  assert.ok(buttonBounds && fitmentBounds);
  expect(buttonBounds.y + buttonBounds.height).toBeLessThan(fitmentBounds.y);

  await toggle.focus();
  await page.keyboard.press("Enter");
  const photoToggle = page.getByRole("button", { name: "Show workshop photo" });
  await expect(photoToggle).toBeFocused();
  await expect(
    page.getByRole("status").filter({ hasText: "Scroll to turn the rotor." }),
  ).toBeVisible();
  await expect.poll(loadedRenderer).toBe(true);
  await expect.poll(draws).toBeGreaterThan(0);
  expect(await page.locator(".storefront-hero").boundingBox()).toEqual(
    heroSize,
  );
  expect(
    await page
      .locator(canvas)
      .evaluate((element) => getComputedStyle(element).pointerEvents),
  ).toBe("none");

  const beforeScroll = await draws();
  await page.mouse.move(1100, 260);
  await page.mouse.wheel(0, 210);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
  await expect.poll(draws).toBeGreaterThan(beforeScroll);
  await expect
    .poll(async () => {
      const before = await draws();
      await page.evaluate(
        () => new Promise<void>((resolve) => setTimeout(resolve, 200)),
      );
      return (await draws()) - before;
    })
    .toBe(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(canvas)).toHaveCount(0);
  await expect(photoToggle).toHaveCount(0);
  await expect(page.locator(photo)).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(toggle).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(0);
  await toggle.click();
  await expect(
    page.getByRole("status").filter({ hasText: "Scroll to turn the rotor." }),
  ).toBeVisible();
  await photoToggle.click();
  await expect(toggle).toBeFocused();
  await expect(page.locator(canvas)).toHaveCount(0);

  await toggle.click();
  await expect(
    page.getByRole("status").filter({ hasText: "Scroll to turn the rotor." }),
  ).toBeVisible();
  await page.locator(canvas).dispatchEvent("webglcontextlost", {
    cancelable: true,
  });
  await expect(
    page.getByRole("status").filter({ hasText: "3D view unavailable." }),
  ).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(0);
});

test("server-rendered home includes the workshop photo without JavaScript", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "1440px");
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Find parts for your vehicle",
    );
    await expect(page.locator(photo)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "View 3D rotor" }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("data-saving desktop skips WebGL", async ({ page }, info) => {
  test.skip(info.project.name !== "1024px");
  const loadedRenderer = rendererRequests(page);
  await page.addInitScript(() => {
    const connection = new EventTarget();
    Object.defineProperty(connection, "saveData", { value: true });
    Object.defineProperty(navigator, "connection", { value: connection });
  });
  await page.goto("/");
  await expect(page.locator(photo)).toBeVisible();
  await expect(page.getByRole("button", { name: "View 3D rotor" })).toHaveCount(
    0,
  );
  expect(await loadedRenderer()).toBe(false);
});

test("failed WebGL keeps the photo and working search", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "1440px");
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        return type.startsWith("webgl")
          ? null
          : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "View 3D rotor" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "3D view unavailable." }),
  ).toBeVisible();
  await expect(page.locator(photo)).toBeVisible();
  await expect(page.locator(canvas)).toHaveCount(0);
  await page.getByRole("searchbox").fill("brake");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?q=brake$/);
});
