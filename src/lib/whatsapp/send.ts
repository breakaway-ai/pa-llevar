import { sendImage, sendImageBytes, sendText } from "./client";
import { accessTokenFor } from "./credentials";

/** Sends with the token that belongs to this phone number. */
export async function sendTextForRestaurant(phoneNumberId: string, toWaId: string, body: string) {
  return sendText(phoneNumberId, toWaId, body, await accessTokenFor(phoneNumberId));
}

export async function sendImageForRestaurant(
  phoneNumberId: string,
  toWaId: string,
  imageUrl: string,
  caption?: string,
) {
  return sendImage(phoneNumberId, toWaId, imageUrl, caption, await accessTokenFor(phoneNumberId));
}

/** Uploads the PNG with this number's token and sends it, so the QR does not depend on a public URL. */
export async function sendImageBytesForRestaurant(
  phoneNumberId: string,
  toWaId: string,
  png: Buffer,
  caption?: string,
) {
  return sendImageBytes(phoneNumberId, toWaId, png, caption, await accessTokenFor(phoneNumberId));
}
