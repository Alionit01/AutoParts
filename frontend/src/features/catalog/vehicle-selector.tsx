"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import type { Vehicle } from "./contracts";
import { catalogHref, vehicleLabel, type CatalogState } from "./filters";

const emptySelection = { make: "", model: "", year: "", variant: "" };

export function VehicleSelector({
  vehicles,
  state,
  target,
  compact = false,
}: {
  vehicles: Vehicle[];
  state: CatalogState;
  target: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const current = vehicles.find(
    (vehicle) => String(vehicle.id) === state.vehicle_id,
  );
  const [expanded, setExpanded] = useState(!compact);
  const [pending, startTransition] = useTransition();
  const [selection, setSelection] = useState(
    current ? { ...current, year: String(current.year) } : emptySelection,
  );
  const models = vehicles.filter((row) => row.make === selection.make);
  const years = models.filter((row) => row.model === selection.model);
  const variants = years.filter((row) => String(row.year) === selection.year);
  const selected = variants.find((row) => row.variant === selection.variant);

  const options = [
    {
      key: "make",
      label: "Make",
      values: [...new Set(vehicles.map((row) => row.make))],
    },
    {
      key: "model",
      label: "Model",
      values: [...new Set(models.map((row) => row.model))],
    },
    {
      key: "year",
      label: "Year",
      values: [...new Set(years.map((row) => String(row.year)))],
    },
    {
      key: "variant",
      label: "Variant",
      values: variants.map((row) => row.variant),
    },
  ] as const;

  function selectVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setExpanded(!compact);
    startTransition(() =>
      router.push(
        catalogHref(target, {
          ...state,
          vehicle_id: String(selected.id),
          page: undefined,
        }),
      ),
    );
  }

  function clear() {
    setSelection(emptySelection);
    startTransition(() =>
      router.push(
        catalogHref(target, {
          ...state,
          vehicle_id: undefined,
          page: undefined,
        }),
      ),
    );
  }

  return (
    <section
      className={`vehicle-panel ${compact ? "vehicle-compact" : ""}`}
      id="fitment"
      aria-labelledby={`${id}-title`}
    >
      <div className="vehicle-bar">
        <div>
          <h2 id={`${id}-title`}>
            {compact ? "Vehicle fitment" : "Select your vehicle"}
          </h2>
          {current && <p>{vehicleLabel(current)}</p>}
        </div>
        {(compact || current) && (
          <div className="vehicle-tools">
            {compact && (
              <button
                type="button"
                className="text-link"
                aria-expanded={expanded}
                aria-controls={`${id}-form`}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded
                  ? "Hide selector"
                  : current
                    ? "Change vehicle"
                    : "Choose vehicle"}
              </button>
            )}
            {current && (
              <button
                type="button"
                className="text-link"
                onClick={clear}
                disabled={pending}
              >
                Clear vehicle
              </button>
            )}
          </div>
        )}
      </div>
      {vehicles.length === 0 && (
        <p role="status">Vehicle selection is currently unavailable.</p>
      )}
      <form
        id={`${id}-form`}
        className="vehicle-fields"
        hidden={!expanded || !vehicles.length}
        onSubmit={selectVehicle}
      >
        {options.map(({ key, label, values }, index) => (
          <div key={key} className="vehicle-control">
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <select
              id={`${id}-${key}`}
              value={selection[key]}
              required
              disabled={values.length === 0}
              onChange={(event) =>
                setSelection({
                  ...selection,
                  [key]: event.target.value,
                  ...Object.fromEntries(
                    options.slice(index + 1).map((field) => [field.key, ""]),
                  ),
                })
              }
            >
              <option value="">
                {label === "Year"
                  ? "Select year"
                  : `Select ${label.toLowerCase()}`}
              </option>
              {values.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
        ))}
        <button
          className="catalog-button"
          disabled={!selected || pending}
          type="submit"
        >
          {pending
            ? "Checking fitment…"
            : compact
              ? "Apply vehicle"
              : "Find matching parts"}
        </button>
      </form>
    </section>
  );
}
