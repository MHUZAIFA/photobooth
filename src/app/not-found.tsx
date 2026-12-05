import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page section" style={{ maxWidth: 620 }}>
      <span className="eyebrow">404</span>
      <h1>This frame came out blank</h1>
      <p>The page you were looking for isn&apos;t here. Maybe it moved, or maybe the link got cut short.</p>
      <Link className="btn btn-primary" href="/">
        Back to the start
      </Link>
    </div>
  );
}
