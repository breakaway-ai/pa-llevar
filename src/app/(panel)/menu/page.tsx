import { requireRestaurant } from "@/lib/auth";
import { IconCamera } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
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
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Menú del día"
        lede="Una foto del pizarrón basta. Revisas nombres y precios, y publicas para que ya puedan pedir."
      />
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
        <EmptyState title="Hoy todavía no hay menú" icon={<IconCamera className="size-7" />}>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Tómale una foto al pizarrón o a la hoja del día.</li>
            <li>Revisa que los nombres y los precios estén bien.</li>
            <li>Publica. A partir de ahí tus clientes ya pueden pedir.</li>
          </ol>
        </EmptyState>
      )}
    </div>
  );
}
