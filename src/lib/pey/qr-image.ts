import QRCode from "qrcode";

/** Draws the CoDi payload ourselves. pey's PNG can be missing or a file WhatsApp accepts and never shows. */
export async function renderCodiQr(payload: string): Promise<Buffer | null> {
  const text = payload.trim();
  // A real CoDi payload is a long JSON string. Short placeholders are not a code.
  if (text.length < 20) return null;
  try {
    return await QRCode.toBuffer(text, {
      type: "png",
      errorCorrectionLevel: "L",
      margin: 2,
      width: 640,
    });
  } catch (err) {
    console.error("[pey] no se pudo dibujar el QR", err);
    return null;
  }
}
