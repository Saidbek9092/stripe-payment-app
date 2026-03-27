import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/Order";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function OrdersPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/auth/signin");
  }

  await connectDB();
  const orderDocs = await Order.find({ userId: session.user.id })
    .sort({ createdAt: -1 })
    .lean();

  const orders = orderDocs.map((order) => ({
    ...order,
    _id: order._id.toString(),
    createdAt: order.createdAt.toISOString(),
  }));

  const statusConfig: Record<string, { label: string; className: string; icon: string }> = {
    pending: { label: "Pending", className: "bg-yellow-100 text-yellow-800 border-yellow-300", icon: "clock" },
    completed: { label: "Completed", className: "bg-green-100 text-green-800 border-green-300", icon: "check" },
    failed: { label: "Failed", className: "bg-red-100 text-red-800 border-red-300", icon: "x" },
    refunded: { label: "Refunded", className: "bg-gray-100 text-gray-800 border-gray-300", icon: "undo" },
  };

  const totalSpent = orders
    .filter((o) => o.status === "completed")
    .reduce((sum, o) => sum + o.amount, 0);

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">My Orders</h1>
            <p className="text-muted-foreground mt-1">
              {orders.length} order{orders.length !== 1 ? "s" : ""}
              {totalSpent > 0 && (
                <span className="ml-2">
                  &middot; ${(totalSpent / 100).toFixed(2)} total spent
                </span>
              )}
            </p>
          </div>
          <Link href="/">
            <Button>Continue Shopping</Button>
          </Link>
        </div>

        {orders.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="text-lg font-medium mb-1">No orders yet</p>
              <p className="text-muted-foreground mb-6">
                Your purchases will appear here
              </p>
              <Link href="/">
                <Button>Browse Products</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const config = statusConfig[order.status] || statusConfig.pending;
              return (
                <Card key={order._id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          order.status === "completed" ? "bg-green-100" :
                          order.status === "failed" ? "bg-red-100" :
                          order.status === "refunded" ? "bg-gray-100" :
                          "bg-yellow-100"
                        }`}>
                          {order.status === "completed" && (
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {order.status === "pending" && (
                            <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                          {order.status === "failed" && (
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          )}
                          {order.status === "refunded" && (
                            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a5 5 0 010 10H9m-6-4l-3-3m0 0l3-3" />
                            </svg>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">
                              {order.products.map((p) => p.name).join(", ")}
                            </p>
                            <Badge variant="outline" className={config.className}>
                              {config.label}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {new Date(order.createdAt).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                            <span className="ml-2 text-xs opacity-60">#{order._id.slice(-8)}</span>
                          </p>
                        </div>
                      </div>
                      <p className="text-xl font-bold tabular-nums">
                        ${(order.amount / 100).toFixed(2)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
