import Link from "next/link";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link className="wordmark" href={href} aria-label="AutoParts home">
      <span className="registration-mark" aria-hidden="true" />
      AutoParts
    </Link>
  );
}
