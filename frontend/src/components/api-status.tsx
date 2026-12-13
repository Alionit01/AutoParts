import { Suspense } from "react";
import { apiDocsUrl, getApiHealth, type ApiHealth } from "@/lib/api";

const statusCopy: Record<ApiHealth, string> = {
  ready: "API and database connected",
  "database-unavailable": "Database unavailable",
  "api-unavailable": "API unavailable",
};

async function HealthResult() {
  const status = await getApiHealth();

  return (
    <p
      role="status"
      className={status === "ready" ? "text-petrol" : "text-oxide"}
    >
      {statusCopy[status]}
    </p>
  );
}

export function ApiStatus() {
  return (
    <section
      className="information-section"
      id="api-status"
      aria-labelledby="api-title"
    >
      <div className="layout-shell status-inner">
        <div>
          <h2 id="api-title">API status</h2>
          <Suspense
            fallback={<p role="status">Checking API and database…</p>}
          >
            <HealthResult />
          </Suspense>
        </div>
        <a className="text-link" href={apiDocsUrl()}>
          Open Swagger UI
        </a>
      </div>
    </section>
  );
}
