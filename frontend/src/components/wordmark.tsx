import Link from "next/link";

export function Wordmark() {
  return (
    <Link className="wordmark" href="/" aria-label="AutoParts home">
      <span className="registration-mark" aria-hidden="true" />
      AutoParts
    </Link>
  );
}
