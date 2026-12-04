import { ImageResponse } from "next/og";
import { formatMXN } from "@/lib/domain/money";
import { BUSINESS_TZ } from "@/lib/domain/time";
import type { MenuImageData } from "./repo";

export const MENU_IMAGE_SIZE = { width: 1080, height: 1350 };

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  timeZone: BUSINESS_TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** "2026-12-05" -> "Sábado 5 de diciembre" */
export function menuDateLabel(businessDay: string): string {
  const label = dateFormat.format(new Date(`${businessDay}T18:00:00Z`)).replace(",", "");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function byCategory(dishes: MenuImageData["dishes"]) {
  const groups = new Map<string, MenuImageData["dishes"]>();
  for (const dish of dishes) {
    const key = dish.category || "Menú";
    groups.set(key, [...(groups.get(key) ?? []), dish]);
  }
  return [...groups.entries()];
}

/** The menu image customers receive on WhatsApp: 1080 x 1350, grouped by category. Colors match docs/design.md (Satori cannot read the CSS variables). */
export function renderMenuImage(data: MenuImageData): ImageResponse {
  const groups = byCategory(data.dishes);
  // Long menus get smaller type so every dish and price stays on the image.
  const rows = data.dishes.length + groups.length * 1.6;
  const dishSize = Math.max(24, Math.min(44, Math.floor(900 / Math.max(rows, 1))));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F7F1E8",
          padding: 56,
          fontFamily: "sans-serif",
          color: "#2C1810",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            backgroundColor: "#6F2C16",
            color: "#FFFCF7",
            borderRadius: 32,
            padding: "36px 32px",
          }}
        >
          <div style={{ display: "flex", fontSize: 30, letterSpacing: 6 }}>MENÚ DEL DÍA</div>
          <div style={{ display: "flex", fontSize: 68, fontWeight: 700, textAlign: "center", marginTop: 8 }}>
            {data.restaurantName}
          </div>
          <div style={{ display: "flex", fontSize: 32, marginTop: 8 }}>{menuDateLabel(data.businessDay)}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: 28 }}>
          {groups.map(([category, dishes]) => (
            <div key={category} style={{ display: "flex", flexDirection: "column", marginTop: dishSize * 0.5 }}>
              <div
                style={{
                  display: "flex",
                  fontSize: Math.round(dishSize * 0.8),
                  fontWeight: 700,
                  color: "#8C3A1E",
                  letterSpacing: 2,
                  borderBottom: "3px solid #E4D3C1",
                  paddingBottom: 6,
                }}
              >
                {category.toUpperCase()}
              </div>
              {dishes.map((dish, i) => (
                <div
                  key={`${dish.name}-${i}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: dishSize,
                    marginTop: Math.round(dishSize * 0.35),
                  }}
                >
                  <div style={{ display: "flex", flexShrink: 1 }}>
                    {dish.emoji ? `${dish.emoji}  ${dish.name}` : dish.name}
                  </div>
                  <div style={{ display: "flex", fontWeight: 700, marginLeft: 24 }}>{formatMXN(dish.priceCents)}</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: "#6F2C16" }}>
          Pide por este chat y paga con CoDi desde la app de tu banco
        </div>
      </div>
    ),
    MENU_IMAGE_SIZE,
  );
}

/**
 * PNG bytes of the menu image. Emoji glyphs are downloaded while rendering; if
 * that fails the menu is drawn without them rather than not at all.
 */
export async function renderMenuPng(data: MenuImageData): Promise<Buffer> {
  try {
    return Buffer.from(await renderMenuImage(data).arrayBuffer());
  } catch (err) {
    console.warn("[menu] imagen sin emojis: no se pudieron cargar", err);
    const plain = { ...data, dishes: data.dishes.map((d) => ({ ...d, emoji: "" })) };
    return Buffer.from(await renderMenuImage(plain).arrayBuffer());
  }
}
