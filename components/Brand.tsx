import Link from "next/link";
export function Brand() {
  return (
    <Link className="wordmark" href="/">
      <img width="34" height="34" alt="" src="/star.svg" />
      Karo
    </Link>
  );
}
