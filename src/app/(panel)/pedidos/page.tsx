import { requireRestaurant } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { peyMode } from "@/lib/env";
import { hasPublishedMenuToday, todaysOrders } from "@/lib/panel/queries";
import { LiveOrders } from "./live";

export const metadata = { title: "Pedidos · Pa' llevar" };

export default async function OrdersPage() {
  const { restaurant } = await requireRestaurant();
  const [orders, menuPublished] = await Promise.all([
    todaysOrders(restaurant.id),
    hasPublishedMenuToday(restaurant.id),
  ]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pedidos de hoy"
        lede="Cuando alguien pida por WhatsApp, el pedido aparece aquí al momento, sin recargar."
      />
      <LiveOrders
        restaurantId={restaurant.id}
        orders={orders}
        mockPay={peyMode() === "mock"}
        menuPublished={menuPublished}
      />
    </div>
  );
}
