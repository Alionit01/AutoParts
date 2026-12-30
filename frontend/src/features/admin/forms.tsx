"use client";

import { useActionState, useId, useState } from "react";
import type { FormState } from "./contracts";

type Option = { label: string; value: string };
export type EditorField = {
  name: string;
  label: string;
  initial?: string;
  required?: boolean;
  options?: Option[];
  multiline?: boolean;
  type?: "number" | "text";
  min?: number;
  max?: number;
  step?: string;
  maxLength?: number;
  hint?: string;
};
type SaveAction = (state: FormState, form: FormData) => Promise<FormState>;

const initial: FormState = {};

function Feedback({ state }: { state: FormState }) {
  if (state.message)
    return (
      <p role="alert" className="account-error">
        {state.message}
      </p>
    );
  if (state.success)
    return (
      <p role="status" className="admin-success">
        {state.success}
      </p>
    );
  return null;
}

export function EditorForm({
  action,
  fields,
  submit,
}: {
  action: SaveAction;
  fields: EditorField[];
  submit: string;
}) {
  const id = useId();
  const [state, save, pending] = useActionState(action, initial);
  const [values, setValues] = useState<Record<string, string>>({});

  return (
    <form className="account-form admin-form" action={save}>
      {fields.map(
        ({ name, label, initial, options, multiline, hint, ...attributes }) => {
          const error = state.errors?.[name];
          const inputId = `${id}-${name}`;
          const messageId = `${inputId}-message`;
          const common = {
            id: inputId,
            name,
            required: attributes.required,
            value: values[name] ?? initial ?? "",
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error || hint ? messageId : undefined,
            onChange: (
              event: React.ChangeEvent<
                HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
              >,
            ) =>
              setValues((current) => ({
                ...current,
                [name]: event.target.value,
              })),
          };
          return (
            <div className="account-field" key={name}>
              <label htmlFor={inputId}>{label}</label>
              {options ? (
                <select {...common} disabled={pending}>
                  <option value="">Select {label.toLowerCase()}</option>
                  {options.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : multiline ? (
                <textarea
                  {...common}
                  rows={4}
                  maxLength={attributes.maxLength}
                  readOnly={pending}
                />
              ) : (
                <input {...attributes} {...common} readOnly={pending} />
              )}
              {(error || hint) && (
                <p
                  id={messageId}
                  className={error ? "account-error" : "account-hint"}
                >
                  {error ?? hint}
                </p>
              )}
            </div>
          );
        },
      )}
      <Feedback state={state} />
      <button className="catalog-button" type="submit" disabled={pending}>
        {pending ? "Saving…" : submit}
      </button>
    </form>
  );
}

export function AdminAction({
  action,
  label,
  confirm,
}: {
  action: () => Promise<FormState>;
  label: string;
  confirm?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState(async () => {
    const result = await action();
    if (result.success) setOpen(false);
    return result;
  }, initial);

  return (
    <div className="admin-action">
      {confirm && !open ? (
        <button
          type="button"
          className="commerce-secondary"
          onClick={() => setOpen(true)}
        >
          {label}
        </button>
      ) : (
        <form action={run}>
          {confirm && <p className="account-hint">{confirm}</p>}
          <div className="commerce-actions">
            <button
              type="submit"
              className={`commerce-secondary${confirm ? " commerce-danger" : ""}`}
              disabled={pending}
              autoFocus={!!confirm}
            >
              {pending
                ? "Saving…"
                : confirm
                  ? `Confirm ${label.toLowerCase()}`
                  : label}
            </button>
            {confirm && (
              <button
                type="button"
                className="text-link"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Keep current
              </button>
            )}
          </div>
        </form>
      )}
      <Feedback state={state} />
    </div>
  );
}
