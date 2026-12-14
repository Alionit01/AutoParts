import Image from "next/image";
import { ApiStatus } from "@/components/api-status";

export const dynamic = "force-dynamic";

const fitmentFields = ["Make", "Model", "Year", "Variant"];

export default function Home() {
  return (
    <>
      <section className="layout-shell hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">Find parts for your vehicle</h1>
          <p>
            AutoParts is building a way to match replacement parts to the exact
            make, model, year and variant of vehicles in Pakistan.
          </p>
          <a className="primary-link" href="#fitment">
            See how fitment works
          </a>
        </div>
        <div className="hero-media">
          <Image
            alt="A ventilated brake rotor and brake pads on a workshop bench"
            src="/workbench-brake-rotor.webp"
            fill
            preload
            sizes="(min-width: 80rem) 710px, (min-width: 48rem) 55vw, 100vw"
          />
        </div>
      </section>

      <section
        className="information-section"
        id="fitment"
        aria-labelledby="fitment-title"
      >
        <div className="layout-shell fitment-inner">
          <div>
            <h2 id="fitment-title">Vehicle fitment</h2>
            <p>
              These details identify which parts are compatible with your
              vehicle.
            </p>
          </div>
          <ol className="fitment-fields" role="list">
            {fitmentFields.map((field) => (
              <li key={field}>{field}</li>
            ))}
          </ol>
        </div>
      </section>

      <ApiStatus />
    </>
  );
}
