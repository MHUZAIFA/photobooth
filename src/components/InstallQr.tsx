"use client";

import { useEffect, useState } from "react";
import { QrCode } from "./QrCode";

/** On a computer, a QR to open the booth on your phone (where the camera is). Hidden on phones. */
export function InstallQr() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!coarse) setUrl(`${window.location.origin}/booth?from=qr`);
  }, []);
  if (!url) return null;
  return (
    <div className="install-qr">
      <QrCode value={url} size={128} label="QR code that opens the booth on your phone" />
      <p>
        <strong>On your phone?</strong>
        <br />
        Scan to open the booth there, then add it to your home screen.
      </p>
    </div>
  );
}
