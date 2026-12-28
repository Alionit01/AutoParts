export function shoppingReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/")) return;
  const origin = "https://autoparts.invalid";
  const url = URL.parse(value, origin);
  if (
    url &&
    url.origin === origin &&
    /^\/(cart|checkout|products\/[1-9]\d*|account\/orders(?:\/[1-9]\d*(?:\/confirmation)?)?)$/.test(
      url.pathname,
    )
  ) {
    return `${url.pathname}${url.search}`;
  }
}

export function authPath(mode: "login" | "register", returnTo?: string) {
  return returnTo
    ? `/${mode}?${new URLSearchParams({ next: returnTo })}`
    : `/${mode}`;
}
