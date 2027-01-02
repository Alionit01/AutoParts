export type AuthUser = {
  id: number;
  email: string;
  display_name: string;
  role: "customer" | "admin";
  is_demo: boolean;
};

export type AuthSession = {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: AuthUser;
};

export type FormState = {
  message?: string;
  errors?: Partial<Record<"email" | "display_name" | "password", string>>;
  saved?: boolean;
};

export function isAuthUser(value: unknown): value is AuthUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "email" in value &&
    typeof value.email === "string" &&
    "display_name" in value &&
    typeof value.display_name === "string" &&
    "role" in value &&
    (value.role === "customer" || value.role === "admin") &&
    "is_demo" in value &&
    typeof value.is_demo === "boolean"
  );
}

export function isAuthSession(value: unknown): value is AuthSession {
  return (
    typeof value === "object" &&
    value !== null &&
    "access_token" in value &&
    typeof value.access_token === "string" &&
    "token_type" in value &&
    value.token_type === "bearer" &&
    "expires_in" in value &&
    typeof value.expires_in === "number" &&
    Number.isSafeInteger(value.expires_in) &&
    value.expires_in > 0 &&
    "user" in value &&
    isAuthUser(value.user)
  );
}
