import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

test("homepage, category navigation and keyboard access", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Find parts for your vehicle",
  );
  await expect(
    page.getByRole("heading", { name: "Featured parts" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Select your vehicle" }),
  ).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.click();
  }
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Categories", exact: true })
    .click();
  await expect(page).toHaveURL(/#categories$/);
  await expect(
    page.getByRole("heading", { name: "Shop by category" }),
  ).toBeInViewport();

  const docsUrl = await page
    .getByRole("link", { name: "API documentation" })
    .getAttribute("href");
  assert.ok(docsUrl);
  const docs = await page.request.get(docsUrl);
  expect(docs.ok()).toBe(true);
  expect(await docs.text()).toContain("Swagger UI");
  const health = await page.request.get(
    new URL("/api/v1/health", docsUrl).href,
  );
  expect(await health.json()).toEqual({ status: "ok", database: "ok" });
});
