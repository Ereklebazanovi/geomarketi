import OrderDetail from "@/components/admin/OrderDetail";

/**
 * ბარათი კლიენტის კომპონენტია (real-time სტატუსი, ავტორიზებული ღილაკი),
 * `params` კი Next 16-ში Promise-ია — ამიტომ id აქ, სერვერზე იშლება.
 */
export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  return <OrderDetail orderId={id} />;
}
