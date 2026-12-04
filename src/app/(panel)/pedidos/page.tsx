import { requireRestaurant } from "@/lib/auth";
import { peyMode } from "@/lib/env";
import { todaysOrders } from "@/lib/panel/queries";
import { LiveOrders } from "./live";

export const metadata = { title: "Pedidos · Pa' llevar" };

export default async function OrdersPage() {
  const { restaurant } = await requireRestaurant();
  const orders = await todaysOrders(restaurant.id);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">Pedidos de hoy</h1>
      <LiveOrders restaurantId={restaurant.id} orders={orders} mockPay={peyMode() === "mock"} />
    </div>
  );
}
