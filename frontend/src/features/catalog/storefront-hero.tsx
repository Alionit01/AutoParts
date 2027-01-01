import Image from "next/image";
import { CatalogSearch } from "./catalog-search";
import { RotorPreview } from "./rotor-preview";

export function StorefrontHero({ vehicleId }: { vehicleId?: string }) {
  return (
    <section className="storefront-hero" aria-labelledby="storefront-title">
      <div className="layout-shell storefront-hero-inner">
        <div className="storefront-hero-copy">
          <p className="storefront-kicker">
            Parts for Pakistani-market vehicles
          </p>
          <h1 id="storefront-title">Find parts for your vehicle</h1>
          <p className="storefront-intro">
            Search by part name or SKU, or choose your vehicle to see matching
            parts.
          </p>
          <CatalogSearch state={{ vehicle_id: vehicleId }} />
        </div>
      </div>
      <div className="storefront-hero-media">
        <Image
          src="/workbench-brake-rotor.webp"
          fill
          preload
          alt=""
          sizes="(min-width: 56rem) 58vw, 100vw"
        />
        <RotorPreview />
      </div>
    </section>
  );
}
