import { ProductCard } from "@/components/ProductCard";
import { Badge } from "@/components/ui/badge";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/Order";

const products = [
  {
    name: "Starter Pack",
    description: "Perfect for trying out our service with basic features.",
    price: 10,
  },
  {
    name: "Pro Plan",
    description: "Ideal for professionals who need more power and flexibility.",
    price: 20,
  },
  {
    name: "Business Plan",
    description: "Built for teams with advanced collaboration features.",
    price: 30,
  },
  {
    name: "Growth Pack",
    description: "Scale your business with enhanced analytics and support.",
    price: 40,
  },
  {
    name: "Enterprise Plan",
    description: "Full-featured solution for large organizations.",
    price: 50,
  },
  {
    name: "Ultimate Bundle",
    description: "Everything included with priority support and custom features.",
    price: 60,
  },
];

export default async function Home() {
  const session = await auth();
  let purchasedProducts: string[] = [];

  if (session?.user?.id) {
    await connectDB();
    const orders = await Order.find({
      userId: session.user.id,
      status: "completed",
    }).lean();
    purchasedProducts = orders.flatMap((order) =>
      order.products.map((p) => p.name)
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-12">
          <div className="flex justify-center mb-4">
            <Badge variant="outline" className="text-yellow-600 border-yellow-600">
              Test Mode
            </Badge>
          </div>
          <h1 className="text-4xl font-bold mb-4">Stripe Payment Testing</h1>
          <p className="text-muted-foreground">
            Select a product to test Stripe Checkout integration
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard
              key={product.name}
              name={product.name}
              description={product.description}
              price={product.price}
              purchased={purchasedProducts.includes(product.name)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
