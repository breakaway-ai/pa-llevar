import { sendImage, sendText } from "./client";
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
