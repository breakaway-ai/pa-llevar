import { requireRestaurant } from "@/lib/auth";
import { IconCamera } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { isPublishedToday } from "@/lib/domain/time";
import { menuPanel } from "@/lib/menu";
import { MenuEditor } from "./menu-editor";
import { PhotoUpload } from "./photo-upload";

export const metadata = { title: "Menú · Pa' llevar" };

const STATUS_BADGE = {
  live: { label: "Publicado hoy", tone: "bg-cilantro-soft text-cilantro" },
  old: { label: "Publicado otro día", tone: "bg-maiz text-maiz-deep" },
};

export default async function MenuPage() {
  const { restaurant } = await requireRestaurant();
  const editable = await menuPanel().editableMenu(restaurant.id);
  const liveToday = editable ? isPublishedToday(editable.menu.status, editable.menu.businessDay) : false;
  const status = editable?.menu.status === "published" ? (liveToday ? "live" : "old") : "draft";
  const badge = status === "live" || status === "old" ? STATUS_BADGE[status] : null;

  return (
    <PhotoUpload
      hasMenu={Boolean(editable)}
      canStartBlank={!editable || (editable.menu.status === "published" && !liveToday)}
      imageUrl={editable?.menu.imageUrl ?? null}
      menuId={editable?.menu.id ?? null}
      menuStatus={status}
      canPublish={Boolean(editable && editable.dishes.some((dish) => dish.available))}
      header={
        <PageHeader
          title="Menú del día"
          badge={badge ? <span className={`badge ${badge.tone}`}>{badge.label}</span> : undefined}
          lede="Una foto del pizarrón basta, o escríbelo a mano. Revisas nombres y precios, y publicas para que ya puedan pedir."
        />
      }
    >
      {editable ? (
        <MenuEditor
          menuId={editable.menu.id}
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
            <li>La foto de la derecha es de ejemplo. Cargar foto lee ese pizarrón, o elige otra.</li>
            <li>Revisa que los nombres y los precios estén bien.</li>
            <li>Publica. A partir de ahí tus clientes ya pueden pedir.</li>
          </ol>
        </EmptyState>
      )}
    </PhotoUpload>
  );
}
