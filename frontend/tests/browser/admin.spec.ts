import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function signInAdmin(page: Page) {
  await page.goto("/login");
  await page
    .getByLabel("Email address")
    .fill("admin@autoparts-demo.example.com");
  await page.getByLabel("Password").fill("AutoPartsDemoAdmin!26");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Administration" }),
  ).toBeVisible();
}

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Administration" });
}

async function capture(page: Page, project: string, step: string) {
  const directory = process.env.AUTOPARTS_ADMIN_SCREENSHOT_DIR;
  if (!directory || (project !== "390px" && project !== "1440px")) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(
      directory,
      `${project === "390px" ? "mobile" : "desktop"}-${step}.jpg`,
    ),
    quality: 88,
    fullPage: true,
    animations: "disabled",
  });
}

async function expectReflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

test("administrator manages categories, parts, stock, vehicles and exact fitments", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  const suffix = randomUUID().slice(0, 8);
  const category = `Workshop supplies ${suffix}`;
  const part = `Workshop filter ${suffix}`;
  const sku = `QA-${suffix}`;
  const model = `Workshop ${suffix}`;
  await signInAdmin(page);

  await nav(page).getByRole("link", { name: "Categories" }).click();
  await page.getByRole("link", { name: "Add category" }).click();
  await page.getByLabel("Name", { exact: true }).fill(category);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page).toHaveURL(/\/admin\/categories\/\d+$/);
  const categoryUrl = page.url();
  await expect(
    page.getByRole("heading", { name: "Edit category" }),
  ).toBeVisible();

  await nav(page).getByRole("link", { name: "Vehicles" }).click();
  await page.getByRole("link", { name: "Add vehicle" }).click();
  await page.getByLabel("Make", { exact: true }).fill("Fixture");
  await page.getByLabel("Model", { exact: true }).fill(model);
  await page.getByLabel("Year", { exact: true }).fill("2024");
  await page.getByLabel("Variant", { exact: true }).fill("1.5 MT");
  await page.getByRole("button", { name: "Create vehicle" }).click();
  await expect(page).toHaveURL(/\/admin\/vehicles\/\d+$/);
  const vehicleUrl = page.url();
  const vehicleId = new URL(vehicleUrl).pathname.split("/").at(-1)!;

  await nav(page).getByRole("link", { name: "Products" }).click();
  await page.getByRole("link", { name: "Add product" }).click();
  await page.getByLabel("SKU").fill(sku);
  await page.getByLabel("Name", { exact: true }).fill(part);
  await page.getByLabel("Brand").fill("Workshop Fixture");
  await page
    .getByLabel("Category", { exact: true })
    .selectOption({ label: category });
  await page.getByLabel("Price (PKR)").fill("1234.50");
  await page.getByLabel("Description").fill("An illustrative workshop filter.");
  await page.getByLabel("Illustration path").fill("/catalog/oil.webp");
  await page.getByLabel("Stock quantity").fill("3");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
  const productUrl = page.url();
  const productId = new URL(productUrl).pathname.split("/").at(-1)!;

  const stock = page.getByRole("region", { name: "Stock and visibility" });
  await expect(stock).toContainText("3 in stock");
  await stock.getByLabel("Stock quantity").fill("7");
  const update = stock.getByRole("button", { name: "Update stock" });
  await update.focus();
  await expect(update).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(stock.getByRole("status")).toHaveText("Stock updated.");
  await expect(stock).toContainText("7 in stock");
  const editedDescription = "Updated filter description for the demo catalog.";
  const details = page.getByRole("region", { name: "Part details" });
  await details.getByLabel("Description").fill(editedDescription);
  await details.getByRole("button", { name: "Save product" }).click();
  await expect(details.getByRole("status")).toHaveText("Changes saved.");

  const fitments = page.getByRole("region", { name: "Vehicle fitments" });
  await fitments.getByLabel("Find a vehicle").fill(model);
  await fitments.getByRole("button", { name: "Find vehicle" }).click();
  await fitments.getByLabel("Vehicle", { exact: true }).selectOption(vehicleId);
  await fitments.getByRole("button", { name: "Add fitment" }).click();
  await expect(
    fitments.getByRole("table", { name: "Assigned vehicle fitments" }),
  ).toContainText(model);
  await expectReflow(page);
  if (testInfo.project.name === "390px") {
    await page.setViewportSize({ width: 320, height: 900 });
    await expectReflow(page);
    await page.setViewportSize({ width: 390, height: 900 });
  }
  await capture(page, testInfo.project.name, "product");

  await page.goto(`/products/${productId}?vehicle_id=${vehicleId}`);
  await expect(
    page.getByRole("heading", { name: part, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Compatibility" }),
  ).toContainText("Fits selected vehicle");
  await expect(page.getByText("PKR 1,234.50", { exact: true })).toBeVisible();
  await expect(
    page.getByText(editedDescription, { exact: true }),
  ).toBeVisible();

  await page.goto(vehicleUrl);
  await page
    .getByRole("button", { name: "Delete vehicle", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete vehicle" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Remove the vehicle’s product fitments",
  );
  await page.goto(productUrl);
  await fitments.getByRole("button", { name: "Remove fitment" }).click();
  await expect(fitments).toContainText("This product has no vehicle fitments.");

  await stock
    .getByRole("button", { name: "Deactivate product", exact: true })
    .click();
  await stock
    .getByRole("button", { name: "Confirm deactivate product" })
    .click();
  await expect(stock.getByText("Inactive", { exact: true })).toBeVisible();
  await page.goto(`/products/${productId}`);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();

  await page.goto(categoryUrl);
  await page
    .getByRole("button", { name: "Deactivate category", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm deactivate category" })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Visibility" })
      .getByText("Inactive", { exact: true }),
  ).toBeVisible();
  await page.goto(vehicleUrl);
  await page
    .getByRole("button", { name: "Delete vehicle", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete vehicle" }).click();
  await expect(page).toHaveURL(/\/admin\/vehicles$/);
});

test("administrator filters the order queue, fulfills and cancels seeded orders", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(45000);
  await signInAdmin(page);
  const docs = await page
    .getByRole("link", { name: "API documentation" })
    .getAttribute("href");
  if (!docs)
    throw new Error("API documentation URL is required for the seeded test.");
  const api = new URL("/api/v1/", docs).href;
  const registration = await request.post(api + "auth/register", {
    data: {
      email: `admin-order-${randomUUID()}@example.com`,
      password: "Administrator order test password!",
      display_name: "Order Queue Tester",
    },
  });
  expect(registration.status()).toBe(201);
  const account = (await registration.json()) as { access_token: string };
  const headers = { Authorization: `Bearer ${account.access_token}` };
  const products = await request.get(api + "products?q=DEMO-TY-YAR-END");
  const { items } = (await products.json()) as { items: { id: number }[] };
  async function placeDemoOrder() {
    const cart = await request.post(api + "cart/items", {
      headers,
      data: { product_id: items[0].id, quantity: 1 },
    });
    expect(cart.status()).toBe(200);
    const { quote_version } = (await cart.json()) as { quote_version: string };
    const checkout = await request.post(api + "checkout", {
      headers,
      data: {
        idempotency_key: randomUUID(),
        quote_version,
        recipient_name: "Demo Recipient",
        phone: "03001234567",
        address: "15 Garden Road",
        city: "Karachi",
      },
    });
    expect(checkout.status()).toBe(201);
    return (await checkout.json()) as { id: number };
  }
  const order = await placeDemoOrder();

  await nav(page).getByRole("link", { name: "Orders" }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("pending");
  await page.getByLabel("Order number").fill(String(order.id));
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/status=pending&order_id=\d+$/);
  const queue = page.getByRole("table", { name: "Orders" });
  await expect(queue.getByRole("row")).toHaveCount(2);
  await expect(queue).toContainText("Order Queue Tester");
  await queue.getByRole("link", { name: `Order #${order.id}` }).click();
  await expect(
    page.getByRole("region", { name: "Delivery details" }),
  ).toContainText("15 Garden Road");
  await expect(
    page.getByRole("region", { name: "Ordered parts" }),
  ).toContainText("PKR 3,162");
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  await expectReflow(page);
  await capture(page, testInfo.project.name, "order");
  await page.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Shipped" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Delivered" }),
  ).toBeVisible();
  await expect(
    page.getByText("This order has reached its final status."),
  ).toBeVisible();

  const cancellable = await placeDemoOrder();
  await page.goto(`/admin/orders/${cancellable.id}`);
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel order", exact: true }).click();
  await page.getByRole("button", { name: "Confirm cancel order" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Cancelled" }),
  ).toBeVisible();
});
