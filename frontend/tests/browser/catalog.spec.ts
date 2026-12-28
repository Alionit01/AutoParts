import { expect, test, type Page } from "@playwright/test";

function catalogItems(page: Page) {
  return page.locator(".catalog-results-main .product-tile");
}

async function chooseVehicle(
  page: Page,
  make: string,
  model: string,
  year: string,
  variant: string,
) {
  const selector = page.getByRole("region", {
    name: /select your vehicle|vehicle fitment/i,
  });
  await selector
    .getByRole("combobox", { name: "Make", exact: true })
    .selectOption(make);
  await selector
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption(model);
  await selector
    .getByRole("combobox", { name: "Year", exact: true })
    .selectOption(year);
  await selector
    .getByRole("combobox", { name: "Variant", exact: true })
    .selectOption(variant);
  await selector
    .getByRole("button", { name: /find matching parts|apply vehicle/i })
    .click();
}

test("search, sort and pagination preserve the URL and render real product images", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("brake");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?q=brake$/);
  await expect(
    page.getByRole("heading", { name: "Search results", exact: true }),
  ).toBeVisible();
  await expect(catalogItems(page)).toHaveCount(12);

  await page.getByLabel("Sort by").selectOption("price_asc");
  await expect(page).toHaveURL(/sort=price_asc/);
  const prices = await catalogItems(page)
    .locator(".product-price")
    .allTextContents();
  const values = prices.map((price) => Number(price.replace(/[^\d.]/g, "")));
  expect(values).toEqual([...values].sort((a, b) => a - b));
  const firstProduct = await catalogItems(page)
    .first()
    .locator("h3")
    .innerText();

  await page
    .getByRole("navigation", { name: "Pagination" })
    .getByRole("link", { name: "Next" })
    .click();
  await expect(page).toHaveURL(/q=brake&sort=price_asc&page=2/);
  await expect(
    page.getByRole("navigation", { name: "Pagination" }),
  ).toContainText("Page 2 of 2");
  await expect(catalogItems(page).first().locator("h3")).not.toHaveText(
    firstProduct,
  );
  const image = catalogItems(page).first().locator("img");
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(
    page.getByText("Prices, stock and vehicle fitment are simulated."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("catalog filters work in both the rail and mobile drawer", async ({
  page,
}) => {
  await page.goto("/products");
  const trigger = page.getByRole("button", { name: "Filters", exact: true });
  const rail = page.getByRole("complementary", { name: "Catalog filters" });
  await expect(trigger.or(rail)).toBeVisible();
  const mobile = await trigger.isVisible();
  const filters = mobile
    ? page.getByRole("dialog", { name: "Filters", exact: true })
    : rail;
  if (mobile) {
    await trigger.click();
    await expect(filters).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await trigger.click();
  }

  await filters
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption({ label: "Brakes" });
  await filters
    .getByRole("combobox", { name: "Brand", exact: true })
    .selectOption("Axleline");
  await filters.getByLabel("Min price").fill("3000");
  await filters.getByLabel("Max price").fill("6000");
  await filters
    .getByRole("combobox", { name: "Availability", exact: true })
    .selectOption("in_stock");
  await filters.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(
    /category_id=\d+&brand=Axleline&min_price=3000&max_price=6000&availability=in_stock/,
  );
  if (mobile) {
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Filters (5)" }),
    ).toBeVisible();
  }
  await expect(catalogItems(page).first()).toBeVisible();
  expect(await catalogItems(page).locator(".stock-available").count()).toBe(
    await catalogItems(page).count(),
  );
  const prices = await catalogItems(page)
    .locator(".product-price")
    .allTextContents();
  expect(
    prices.every((price) => {
      const value = Number(price.replace(/[^\d.]/g, ""));
      return value >= 3000 && value <= 6000;
    }),
  ).toBe(true);
});

test("vehicle selection, negative fitment and clearing fitment", async ({
  page,
}) => {
  await page.goto("/");
  await chooseVehicle(page, "Toyota", "Corolla", "2017", "1.3 XLi MT");
  await expect(page).toHaveURL(/\/products\?vehicle_id=\d+$/);
  await expect(catalogItems(page)).toHaveCount(9);
  await expect(page.locator(".vehicle-bar")).toContainText(
    "2017 Toyota Corolla",
  );
  await expect(catalogItems(page).locator(".fitment-match")).toHaveCount(9);
  await catalogItems(page).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/products\/\d+\?vehicle_id=\d+$/);
  await expect(
    page.getByRole("region", { name: "Compatibility" }),
  ).toContainText("Fits selected vehicle");

  await page.getByRole("button", { name: "Change vehicle" }).click();
  await chooseVehicle(page, "Kia", "Sportage", "2020", "2.0 FWD");
  await expect(
    page.getByText("No matching fitment", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear vehicle" }).click();
  await expect(page).toHaveURL(/\/products\/\d+$/);
  await expect(
    page.getByText("Select a vehicle to check fitment.", { exact: true }),
  ).toBeVisible();
});

test("category and product links lead to details and back to the category", async ({
  page,
}) => {
  await page.goto("/#categories");
  await page.getByRole("link", { name: /^Brakes \d+ parts/ }).click();
  await expect(page).toHaveURL(/\/categories\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Brakes");
  await expect(catalogItems(page).first()).toBeVisible();
  const name = await catalogItems(page).first().locator("h3").innerText();
  await catalogItems(page).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(
    page.getByRole("region", { name: "Will this part fit?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /illustrative view of/i }),
  ).toBeVisible();
  await page.getByRole("link", { name: /back to parts/i }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Brakes");
});

test("loading, empty, invalid filters and missing products have recovery paths", async ({
  page,
}) => {
  await page.goto("/products");
  await expect(catalogItems(page).first()).toBeVisible();
  let releaseRequest: () => void = () => {};
  const requestGate = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await page.route(
    (url) =>
      url.pathname === "/search" &&
      url.searchParams.get("q") === "nonexistent-demo-part",
    async (route) => {
      await requestGate;
      await route.continue();
    },
  );
  await page.getByRole("searchbox").fill("nonexistent-demo-part");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  try {
    await expect(
      page.getByRole("button", { name: "Searching…" }),
    ).toBeVisible();
  } finally {
    releaseRequest();
  }
  await expect(
    page.getByRole("heading", { name: "No matching parts" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Clear search and filters" }),
  ).toBeVisible();

  await page.goto("/products?min_price=5000&max_price=2000");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "invalid value",
  );
  await page.getByRole("link", { name: "Clear filters and vehicle" }).click();
  await expect(catalogItems(page).first()).toBeVisible();

  await page.goto("/products/2147483647");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Browse all parts" }),
  ).toBeVisible();
});
