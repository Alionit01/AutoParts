import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const accountPassword = "Workshop browser test 2026";

test("registers using the keyboard, edits profile and signs out", async ({
  page,
  context,
}) => {
  const email = `browser-${randomUUID()}@example.com`;
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Create your account",
  );

  const name = page.getByLabel("Name", { exact: true });
  const emailField = page.getByLabel("Email address");
  const password = page.getByLabel("Password", { exact: true });

  await name.focus();
  await page.keyboard.type("Browser Workshop");
  await page.keyboard.press("Tab");
  await expect(emailField).toBeFocused();
  await page.keyboard.type(email);
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await page.keyboard.type(accountPassword);
  await page.keyboard.press("Tab");
  const submit = page.getByRole("button", { name: "Create account" });
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByRole("heading", { name: "Your account" }),
  ).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByText("Customer", { exact: true })).toBeVisible();
  const session = (await context.cookies()).find(
    ({ name }) => name === "autoparts_session",
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    "autoparts_session",
  );

  await page.getByLabel("Display name").fill("Updated Workshop");
  await page.getByRole("button", { name: "Save display name" }).click();
  await expect(page.getByRole("status")).toHaveText("Display name saved.");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Updated Workshop");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    (await context.cookies()).some(({ name }) => name === "autoparts_session"),
  ).toBe(false);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Second account");
  await page.getByLabel("Email address").fill(email.toUpperCase());
  await page.getByLabel("Password").fill(accountPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "could not be created",
  );
  await expect(page.getByLabel("Email address")).toHaveAccessibleDescription(
    "Use another email address or sign in.",
  );
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
    "Second account",
  );
});

test("guards private routes, handles invalid credentials and denies customer admin access", async ({
  page,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  const email = page.getByLabel("Email address");
  const password = page.getByLabel("Password");
  const submit = page.getByRole("button", { name: "Sign in" });

  await email.fill("customer@autoparts-demo.example.com");
  await password.fill("incorrect password");
  await submit.click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Email or password is incorrect.",
  );
  await expect(email).toHaveValue("customer@autoparts-demo.example.com");

  await password.fill("AutoPartsDemoCustomer!26");
  await submit.click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByText("Customer · Demo account", { exact: true }),
  ).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Administrator access is required.",
  );
  await expect(
    page.getByRole("link", { name: "Back to your account" }),
  ).toBeVisible();
});

test("opens the protected administration page for the demo administrator", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email address")
    .fill("admin@autoparts-demo.example.com");
  await page.getByLabel("Password").fill("AutoPartsDemoAdmin!26");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "Administration" }),
  ).toBeVisible();
  await expect(
    page.getByText("Demo administrator account", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Workshop Admin", { exact: true })).toBeVisible();
});

test("account forms reflow and expose labels and visible keyboard focus", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "375px") {
    await page.setViewportSize({ width: 320, height: 780 });
  }
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("link", { name: "Skip to content" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press("Tab");
    const firstField = page.getByLabel(
      path === "/login" ? "Email address" : "Name",
      { exact: true },
    );
    await expect(firstField).toBeFocused();
    await expect(firstField).toHaveCSS("outline-width", "3px");
  }

  await page.getByLabel("Name", { exact: true }).fill("Browser Workshop");
  await page.getByLabel("Email address").fill("workshop@example");
  await page.getByLabel("Password").fill(accountPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Email address")).toHaveAccessibleDescription(
    "Enter a valid email address.",
  );
});
