"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SessionView } from "@/lib/api-types";
import { isId } from "@/lib/ids";
import { sessionApi } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { loadBooth, saveBooth, type StoredBooth } from "./boothStore";
import { BoothApp, type RemoteBooth } from "./BoothApp";

type Status =
  | { kind: "loading" }
  | { kind: "ready"; booth: StoredBooth; view: SessionView }
  | { kind: "missing-key" }
  | { kind: "closed" }
  | { kind: "error"; message: string };

/** Reads the secret from the #fragment, keeps it on this device, then scrubs it from the address bar. */
function takeTokenFromHash(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const k = params.get("k");
  if (k) history.replaceState(null, "", window.location.pathname + window.location.search);
  return k;
}

export function SharedBooth() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const startTab = useSearchParams().get("step");
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    if (!isId(id)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus({ kind: "closed" });
      return;
    }
    const fromHash = takeTokenFromHash();
    const stored = loadBooth(id);
    const token = fromHash ?? stored?.token;
    if (!token) {
      setStatus({ kind: "missing-key" });
      return;
    }
    let cancelled = false;
    sessionApi
      .get(id, token)
      .then((view) => {
        if (cancelled) return;
        const booth: StoredBooth = { ...(stored?.token === token ? stored : {}), token, role: view.role };
        saveBooth(id, booth);
        setStatus({ kind: "ready", booth, view });
      })
      .catch((e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setStatus({ kind: "closed" });
        else setStatus({ kind: "error", message: errorText(e, "Couldn't open the booth.") });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const onClosed = useCallback(() => setStatus({ kind: "closed" }), []);

  const remote: RemoteBooth | null = useMemo(
    () =>
      status.kind === "ready"
        ? { id, token: status.booth.token, role: status.booth.role, guestToken: status.booth.guestToken, initial: status.view, onClosed, startTab }
        : null,
    // Only rebuild when the booth itself changes, not on every status tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status.kind, id, onClosed],
  );

  if (remote) return <BoothApp remote={remote} />;

  return (
    <div className="page section" style={{ maxWidth: 640 }}>
      {status.kind === "loading" && (
        <p className="status" role="status">
          Opening the booth…
        </p>
      )}
      {status.kind === "missing-key" && (
        <>
          <h1>This link is missing its key</h1>
          <p>
            Shared booth links end with a secret part after a <code>#</code>. Some messaging apps cut it off. Ask your person to send the whole link again, or
            to copy it with the Copy button.
          </p>
        </>
      )}
      {status.kind === "closed" && (
        <>
          <h1>This booth has closed</h1>
          <p>
            Shared booths close after 24 hours, or sooner if the person who started it deleted it. The photos have been deleted. If you downloaded the strip,
            it&apos;s still safe on your device.
          </p>
          <Link className="btn btn-primary" href="/booth">
            Start a new strip
          </Link>
        </>
      )}
      {status.kind === "error" && (
        <>
          <h1>We couldn&apos;t open the booth</h1>
          <p role="alert">{status.message}</p>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
