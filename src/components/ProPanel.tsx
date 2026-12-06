"use client";

import { useEffect, useState } from "react";
import { proApi, startCheckout } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { PRO_PRICE } from "@/lib/pricing";
import { useCopy } from "@/hooks/useCopy";
import { usePro, useToast } from "./Providers";
import { QrCode } from "./QrCode";

export function BuyButton() {
  const { pro, loaded } = usePro();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (loaded && pro) return <p className="note">Pro is unlocked on this device. Thank you!</p>;
  return (
    <div style={{ display: "grid", gap: "0.6rem", justifyItems: "start" }}>
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await startCheckout();
          } catch (e) {
            setError(errorText(e, "Checkout couldn't start."));
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening secure checkout…" : `Unlock Pro for ${PRO_PRICE}`}
      </button>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function RestoreForm() {
  const { refresh } = usePro();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A restore QR opens /pro#code=..., so fill the code in for them (and tidy the address bar).
  useEffect(() => {
    const m = /code=([^&]+)/.exec(window.location.hash);
    if (m) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCode(decodeURIComponent(m[1]));
      history.replaceState(null, "", window.location.pathname + "#restore");
      document.getElementById("restore")?.scrollIntoView();
    }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await proApi.restore(code);
      await refresh();
      toast("Pro unlocked on this device.", "success");
      setCode("");
    } catch (err) {
      setError(errorText(err, "That code didn't work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="restore-code">Restore code</label>
        <input
          id="restore-code"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="SBS-XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-describedby={error ? "restore-error" : "restore-hint"}
          aria-invalid={error ? true : undefined}
        />
        <span id="restore-hint" className="field-hint">
          You got this right after paying. It&apos;s also on the Pro page of any device where Pro is already unlocked.
        </span>
        {error && (
          <span id="restore-error" className="error-text" role="alert">
            {error}
          </span>
        )}
      </div>
      <button type="submit" className="btn" disabled={busy || code.trim().length < 8}>
        {busy ? "Checking…" : "Unlock this device"}
      </button>
    </form>
  );
}

export function MyCode() {
  const { pro, code, refresh } = usePro();
  const toast = useToast();
  const copy = useCopy();
  if (!pro || !code) return null;
  return (
    <section className="pro-code" aria-labelledby="pro-code-title">
      <h2 id="pro-code-title" style={{ margin: 0 }}>
        Your restore code
      </h2>
      <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
        <QrCode
          value={`${typeof window === "undefined" ? "" : window.location.origin}/pro#code=${encodeURIComponent(code)}`}
          size={120}
          label="QR code that unlocks Pro on your phone"
        />
        <div>
          <p className="mono" style={{ fontSize: "1.4rem", margin: 0, letterSpacing: "0.05em" }}>
            {code}
          </p>
          <p className="status" style={{ margin: 0 }}>
            Scan with your phone to unlock Pro there too.
          </p>
        </div>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        Save this somewhere safe: a note, a screenshot, your password manager. Enter it on any other device to unlock Pro there. We don&apos;t keep your email,
        so this code is the only way to restore.
      </p>
      <div className="btn-row">
        <button type="button" className="btn btn-small" onClick={() => copy(code, "Code copied.")}>
          Copy code
        </button>
        <button
          type="button"
          className="btn btn-small btn-quiet"
          onClick={async () => {
            try {
              await proApi.forget();
              await refresh();
              toast("Pro removed from this browser. Your code still works elsewhere.");
            } catch (e) {
              toast(errorText(e, "Couldn't remove Pro. Try again."), "error");
            }
          }}
        >
          Remove Pro from this browser
        </button>
      </div>
    </section>
  );
}
