"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, responseJson } from "@/lib/api-server";
import { isAuthSession, isAuthUser, type FormState } from "./contracts";
import { shoppingReturnPath } from "./return-path";
import { readToken, sessionCookie } from "./server";

const unavailable = {
  message: "Account services are temporarily unavailable. Try again.",
};

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

async function authenticate(
  mode: "login" | "register",
  form: FormData,
): Promise<FormState> {
  const email = field(form, "email").trim();
  const password = field(form, "password");
  const displayName = field(form, "display_name").trim();

  const response = await apiRequest(`auth/${mode}`, {
    method: "POST",
    body:
      mode === "register"
        ? { email, password, display_name: displayName }
        : { email, password },
  });
  if (response?.status === 401) {
    return { message: "Email or password is incorrect." };
  }
  if (response?.status === 409) {
    return {
      message: "An account could not be created with this email.",
      errors: { email: "Use another email address or sign in." },
    };
  }
  if (response?.status === 422) {
    const errors: FormState["errors"] = {};
    const problem = await responseJson(response);
    if (
      typeof problem === "object" &&
      problem !== null &&
      "detail" in problem &&
      Array.isArray(problem.detail)
    ) {
      for (const issue of problem.detail as unknown[]) {
        if (
          typeof issue !== "object" ||
          issue === null ||
          !("loc" in issue) ||
          !Array.isArray(issue.loc)
        )
          continue;

        const [, name] = issue.loc;
        if (name === "email") errors.email = "Enter a valid email address.";
        if (name === "display_name") {
          errors.display_name = "Enter a name with 1 to 100 characters.";
        }
        if (name === "password") {
          errors.password =
            mode === "register"
              ? "Use 15 to 128 characters."
              : "Use 1 to 128 characters.";
        }
      }
    }
    return { message: "Check your account details and try again.", errors };
  }
  if (!response?.ok) return unavailable;

  const session = await responseJson(response);
  if (!isAuthSession(session)) return unavailable;
  (await cookies()).set(sessionCookie, session.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.AUTH_COOKIE_SECURE !== "false",
    maxAge: session.expires_in,
    path: "/",
  });
  redirect(
    shoppingReturnPath(form.get("next")) ??
      (session.user.role === "admin" ? "/admin" : "/account"),
  );
}

export async function signIn(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return authenticate("login", form);
}

export async function register(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return authenticate("register", form);
}

export async function signOut(): Promise<FormState> {
  const token = await readToken();
  if (token) {
    const response = await apiRequest("auth/logout", {
      method: "POST",
      token,
    });
    if (response?.status !== 204 && response?.status !== 401)
      return unavailable;
  }
  (await cookies()).delete(sessionCookie);
  redirect("/login");
}

export async function saveProfile(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const token = await readToken();
  if (!token) redirect("/login");

  const response = await apiRequest("auth/me", {
    method: "PATCH",
    token,
    body: { display_name: field(form, "display_name") },
  });
  if (response?.status === 401) redirect("/login");
  if (response?.status === 422) {
    return {
      errors: { display_name: "Enter a name with 1 to 100 characters." },
    };
  }
  if (!response?.ok || !isAuthUser(await responseJson(response)))
    return unavailable;
  revalidatePath("/account");
  return { saved: true };
}
