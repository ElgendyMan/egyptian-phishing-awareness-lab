import QRCode from "qrcode";

/** Builds an internal join URL; the QR payload never leaves the browser. */
export function buildTeamJoinUrl(origin: string, code: string) {
  const url = new URL("/join-team", origin);
  url.searchParams.set("code", code.trim().toUpperCase());
  return url.toString();
}

/** Generates a PNG data URL locally using the installed QR library. */
export function createTeamJoinQrDataUrl(joinUrl: string) {
  return QRCode.toDataURL(joinUrl, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 320,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}
