"use client";

import { useActionState, useState } from "react";
import { register, signIn } from "./actions";
import type { FormState } from "./contracts";

const initialState: FormState = {};

export function AuthForm({
  mode,
  returnTo,
}: {
  mode: "login" | "register";
  returnTo?: string;
}) {
  const creating = mode === "register";
  const submitLabel = creating ? "Create account" : "Sign in";
  const progressLabel = creating ? "Creating account…" : "Signing in…";
  const [state, action, pending] = useActionState(
    creating ? register : signIn,
    initialState,
  );
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  return (
    <form action={action} className="account-form">
      {returnTo && <input type="hidden" name="next" value={returnTo} />}
      {creating && (
        <div className="account-field">
          <label htmlFor="display_name">Name</label>
          <input
            required
            autoComplete="name"
            id="display_name"
            name="display_name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={!!state.errors?.display_name}
            aria-describedby={
              state.errors?.display_name ? "name-error" : undefined
            }
          />
          {state.errors?.display_name && (
            <p id="name-error" className="account-error">
              {state.errors.display_name}
            </p>
          )}
        </div>
      )}
      <div className="account-field">
        <label htmlFor="email">Email address</label>
        <input
          required
          autoComplete="username"
          id="email"
          name="email"
          type="email"
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={!!state.errors?.email}
          aria-describedby={state.errors?.email ? "email-error" : undefined}
        />
        {state.errors?.email && (
          <p id="email-error" className="account-error">
            {state.errors.email}
          </p>
        )}
      </div>
      <div className="account-field">
        <label htmlFor="password">Password</label>
        <input
          required
          autoComplete={creating ? "new-password" : "current-password"}
          id="password"
          name="password"
          type="password"
          minLength={creating ? 15 : undefined}
          aria-invalid={!!state.errors?.password}
          aria-describedby={
            state.errors?.password
              ? "password-error"
              : creating
                ? "password-hint"
                : undefined
          }
        />
        {state.errors?.password ? (
          <p id="password-error" className="account-error">
            {state.errors.password}
          </p>
        ) : (
          creating && (
            <p id="password-hint" className="account-hint">
              Use at least 15 characters.
            </p>
          )
        )}
      </div>
      {state.message && (
        <p role="alert" className="account-error">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        className="primary-link account-submit"
        disabled={pending}
      >
        {pending ? progressLabel : submitLabel}
      </button>
    </form>
  );
}
