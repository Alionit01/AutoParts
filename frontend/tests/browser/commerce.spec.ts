import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const stockedSku = "DEMO-TY-YAR-END";
const soldOutSku = "DEMO-TY-COR-PAD";
const partName = "Outer tie rod end for Toyota Yaris";

async function openPart(page: Page, sku: string) {
  await page.goto(`/search?q=${sku}`);
  const result = page
    .locator(".catalog-results-main")
    .getByRole("link", { name: new RegExp(sku) });
  await result.click();
  await expect(page).toHaveURL(/\/products\/\d+\?q=/);
}

async function capture(page: Page, project: string, step: string) {
  const directory = process.env.AUTOPARTS_SCREENSHOT_DIR;
  const screens: Record<string, string> = {
    "390px": "mobile",
    "768px": "tablet",
    "1440px": "desktop",
  };
  if (directory && screens[project]) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(directory, `${screens[project]}-${step}.jpg`),
      fullPage: true,
      quality: 88,
      animations: "disabled",
    });
  }
}

test("seeded purchase keeps the count, quote and delivery details in sync", async ({
  page,
  context,
}, testInfo) => {
  await openPart(page, stockedSku);
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Ayesha Malik");
  await page
    .getByLabel("Email address")
    .fill(`purchase-${randomUUID()}@example.com`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Demo checkout password!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(partName);

  const add = page.getByRole("button", { name: "Add to cart", exact: true });
  await add.focus();
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Added to cart." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Cart (1)", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Order summary" }),
  ).toContainText("PKR 3,162");
  await capture(page, testInfo.project.name, "cart");
  await page.getByRole("link", { name: "Go to checkout" }).click();
  await expect(
    page.getByRole("heading", { name: "Checkout", exact: true }),
  ).toBeVisible();
  if (testInfo.project.name === "390px") {
    await page.setViewportSize({ width: 320, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.setViewportSize({ width: 390, height: 900 });
  }

  const name = page.getByLabel("Recipient name");
  const phone = page.getByLabel("Phone number");
  const address = page.getByLabel("Street address");
  const city = page.getByLabel("City", { exact: true });
  await name.fill("Ayesha Malik");
  await phone.fill("123");
  await address.fill("21 Garden Road");
  await city.fill("Karachi");
  const place = page.getByRole("button", { name: "Place demo order" });
  await place.click();
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  await expect(phone).toHaveAccessibleDescription(/Pakistani phone number/);
  await expect(name).toHaveValue("Ayesha Malik");
  await phone.fill("0300-1234567");
  await capture(page, testInfo.project.name, "checkout");

  const secondTab = await context.newPage();
  await secondTab.goto("/cart");
  await secondTab
    .getByRole("spinbutton", { name: `Quantity for ${partName}` })
    .fill("2");
  await secondTab.getByRole("button", { name: "Update", exact: true }).click();
  await expect(
    secondTab.getByRole("link", { name: "Cart (2)", exact: true }),
  ).toBeVisible();
  await secondTab.close();

  await place.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Your cart changed.",
  );
  await expect(name).toHaveValue("Ayesha Malik");
  await expect(phone).toHaveValue("0300-1234567");
  await expect(address).toHaveValue("21 Garden Road");
  await expect(city).toHaveValue("Karachi");
  const summary = page.getByRole("region", { name: "Order summary" });
  await expect(summary).toContainText("PKR 6,324");
  await expect(summary).toContainText("Simulated cash on delivery");
  await expect(
    page.getByRole("link", { name: "Cart (2)", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await capture(page, testInfo.project.name, "checkout-updated-quote");
  await place.click();
  await expect(page).toHaveURL(/\/account\/orders\/\d+\/confirmation$/);
  await expect(
    page.getByRole("heading", { name: "Demo order placed" }),
  ).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "Pending" }),
  ).toBeVisible();
  await expect(page.getByText("+923001234567")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Cart (0)", exact: true }),
  ).toBeVisible();
  await capture(page, testInfo.project.name, "confirmation");

  await page.getByRole("link", { name: "Order history" }).click();
  await expect(
    page.getByRole("heading", { name: "Order history" }),
  ).toBeVisible();
  const order = page
    .getByRole("list", { name: "Orders" })
    .getByRole("listitem");
  await expect(order).toContainText("PKR 6,324");
  await order.getByRole("link", { name: /^Order #/ }).click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  const confirm = page.getByRole("button", { name: "Confirm cancellation" });
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Cancelled" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Order history" }).click();
  await expect(order).toContainText("Cancelled");
});

test("guarded checkout and an unavailable part offer clear recovery", async ({
  page,
}) => {
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout$/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Cart Tester");
  await page
    .getByLabel("Email address")
    .fill(`empty-cart-${randomUUID()}@example.com`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Demo checkout password!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
  await openPart(page, soldOutSku);
  await expect(page.getByText("Out of stock", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add to cart" }),
  ).toBeDisabled();
  await page.getByRole("link", { name: "Cart (0)", exact: true }).click();
  await expect(page.getByText("Your cart is empty.")).toBeVisible();
});
