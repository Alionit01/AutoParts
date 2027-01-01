"use client";

import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const RotorScene = lazy(() => import("./rotor-scene"));
const previewMedia =
  "(min-width: 56rem) and (prefers-reduced-motion: no-preference)";

function connection() {
  return (
    navigator as Navigator & {
      connection?: EventTarget & { readonly saveData?: boolean };
    }
  ).connection;
}

function subscribe(change: () => void) {
  const media = window.matchMedia(previewMedia);
  const network = connection();
  media.addEventListener("change", change);
  network?.addEventListener("change", change);
  return () => {
    media.removeEventListener("change", change);
    network?.removeEventListener("change", change);
  };
}

function canOfferPreview() {
  return window.matchMedia(previewMedia).matches && !connection()?.saveData;
}

function serverPreview() {
  return false;
}

class PreviewErrorBoundary extends Component<{
  children: ReactNode;
  onUnavailable: () => void;
}> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onUnavailable();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PreviewControls() {
  const [mode, setMode] = useState<
    "photo" | "loading" | "ready" | "unavailable"
  >("photo");
  const open = mode === "loading" || mode === "ready";
  const ready = useCallback(() => setMode("ready"), []);
  const unavailable = useCallback(() => setMode("unavailable"), []);

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          className="rotor-preview-scene"
          data-visible={mode === "ready"}
        >
          <PreviewErrorBoundary onUnavailable={unavailable}>
            <Suspense fallback={null}>
              <RotorScene onReady={ready} onUnavailable={unavailable} />
            </Suspense>
          </PreviewErrorBoundary>
        </div>
      )}
      <div className="rotor-preview-controls">
        <button
          className="rotor-preview-toggle"
          type="button"
          aria-disabled={mode === "unavailable" || undefined}
          onClick={() => {
            if (mode !== "unavailable") setMode(open ? "photo" : "loading");
          }}
        >
          {open ? "Show workshop photo" : "View 3D rotor"}
        </button>
        <span role="status">
          {mode === "loading" && "Loading 3D rotor…"}
          {mode === "ready" && "Scroll to turn the rotor."}
          {mode === "unavailable" && "3D view unavailable."}
        </span>
      </div>
    </>
  );
}

export function RotorPreview() {
  const eligible = useSyncExternalStore(
    subscribe,
    canOfferPreview,
    serverPreview,
  );
  return eligible ? <PreviewControls /> : null;
}
