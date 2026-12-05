import QRCode from "qrcode";

/** The raw module matrix of a QR code, for drawing straight onto a canvas or as SVG. */
export function qrMatrix(value: string): { size: number; get: (x: number, y: number) => boolean } {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  return { size: qr.modules.size, get: (x, y) => Boolean(qr.modules.get(y, x)) };
}
