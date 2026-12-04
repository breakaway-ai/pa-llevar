import { after } from "next/server";
import { handleInbound } from "@/lib/bot";
import { createWhatsAppHandlers } from "@/lib/whatsapp/inbound";
import { saveInbound, saveOwnerEcho } from "@/lib/whatsapp/repo";

// The bot answers inside after(), so the function must be allowed to outlive the response.
export const maxDuration = 60;

export const { GET, POST } = createWhatsAppHandlers({
  save: saveInbound,
  handle: handleInbound,
  onOwnerEcho: saveOwnerEcho,
  defer: (work) => after(work),
});
