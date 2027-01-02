"use client";

import { useId, useRef, type ReactNode } from "react";

export function Drawer({
  label,
  title,
  children,
  className,
}: {
  label: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div className={className}>
      <button
        ref={trigger}
        type="button"
        className="drawer-trigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="store-drawer"
        aria-labelledby={id}
        onClose={() => trigger.current?.focus()}
      >
        <div className="drawer-head">
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        {children}
      </dialog>
    </div>
  );
}
