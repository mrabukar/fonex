import { OrderPage } from "@/components/console/order";

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  return <OrderPage number={number} />;
}
