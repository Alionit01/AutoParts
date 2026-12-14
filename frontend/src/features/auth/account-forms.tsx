"use client";

import { useActionState, useState } from "react";
import { saveProfile, signOut } from "./actions";
import type { FormState } from "./contracts";

const initialState: FormState = {};

export function ProfileForm({ initialName }: { initialName: string }) {
  const [state, action, pending] = useActionState(saveProfile, initialState);
  const [name, setName] = useState(initialName);

  return (
    <form action={action} className="account-form">
      <div className="account-field">
        <label htmlFor="profile-name">Display name</label>
        <input
          required
          autoComplete="name"
          id="profile-name"
          name="display_name"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={!!state.errors?.display_name}
          aria-describedby={
            state.errors?.display_name ? "profile-name-error" : undefined
          }
        />
        {state.errors?.display_name && (
          <p id="profile-name-error" role="alert" className="account-error">
            {state.errors.display_name}
          </p>
        )}
      </div>
      {state.message && (
        <p role="alert" className="account-error">
          {state.message}
        </p>
      )}
      {state.saved && <p role="status">Display name saved.</p>}
      <button
        type="submit"
        disabled={pending}
        className="primary-link account-submit"
      >
        {pending ? "Saving…" : "Save display name"}
      </button>
    </form>
  );
}

export function SignOutForm() {
  const [state, action, pending] = useActionState(signOut, initialState);

  return (
    <form action={action}>
      <button type="submit" disabled={pending} className="text-link">
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {state.message && (
        <p role="alert" className="account-error">
          {state.message}
        </p>
      )}
    </form>
  );
}
