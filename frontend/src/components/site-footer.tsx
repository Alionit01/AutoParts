import { Wordmark } from "@/components/wordmark";
import { apiDocsUrl } from "@/lib/api";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="layout-shell footer-inner">
        <div>
          <Wordmark />
          <p className="mt-2">
            A parts storefront for Pakistani-market vehicles.
          </p>
        </div>
        {process.env.API_DOCS_ENABLED !== "false" && (
          <a className="footer-link" href={apiDocsUrl()}>
            API documentation
          </a>
        )}
      </div>
    </footer>
  );
}
