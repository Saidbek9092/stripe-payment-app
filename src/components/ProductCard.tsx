"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ProductCardProps {
  name: string;
  description: string;
  price: number;
  purchased?: boolean;
}

export function ProductCard({ name, description, price, purchased }: ProductCardProps) {
  const [loading, setLoading] = useState(false);

  const handleBuyNow = async () => {
    if (purchased) return;
    setLoading(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ productName: name, price }),
      });

      if (response.status === 401) {
        window.location.href = "/auth/signin";
        return;
      }

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        console.error("No checkout URL returned");
        setLoading(false);
      }
    } catch (error) {
      console.error("Checkout error:", error);
      setLoading(false);
    }
  };

  return (
    <Card className="flex flex-col relative overflow-hidden">
      {purchased && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="bg-green-600/15 absolute inset-0" />
          <span className="text-green-700 font-extrabold text-4xl tracking-widest uppercase -rotate-45 select-none border-4 border-green-700/50 px-6 py-2 rounded-md">
            PAID
          </span>
        </div>
      )}
      <CardHeader>
        <CardTitle>{name}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow">
        <p className="text-3xl font-bold">${price}</p>
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          onClick={handleBuyNow}
          disabled={loading || purchased}
        >
          {purchased ? "Purchased" : loading ? "Redirecting..." : "Buy Now"}
        </Button>
      </CardFooter>
    </Card>
  );
}
