import { requireRestaurant } from "@/lib/auth";
import { businessDay } from "@/lib/domain/time";
import { menuPanel } from "@/lib/menu";
import { MenuEditor } from "./menu-editor";
import { PhotoUpload } from "./photo-upload";

export const metadata = { title: "Menú · Pa' llevar" };

export default async function MenuPage() {
  const { restaurant } = await requireRestaurant();
  const editable = await menuPanel().editableMenu(restaurant.id);
  const liveToday = editable?.menu.status === "published" && editable.menu.businessDay === businessDay();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">Menú del día</h1>
      <PhotoUpload hasMenu={Boolean(editable)} />
      {editable ? (
        <MenuEditor
          menuId={editable.menu.id}
          status={editable.menu.status === "published" ? (liveToday ? "live" : "old") : "draft"}
          imageUrl={editable.menu.imageUrl}
          dishes={editable.dishes.map((d) => ({
            id: d.id,
            name: d.name,
            description: d.description,
            category: d.category,
            emoji: d.emoji,
            priceCents: d.priceCents,
            available: d.available,
          }))}
        />
      ) : (
        <p className="rounded-2xl bg-white p-4 text-stone-600">
          Todavía no hay menú. Tómale una foto al pizarrón o a la hoja de hoy y yo saco los platillos y precios para
          que los revises.
        </p>
      )}
    </div>
  );
}
