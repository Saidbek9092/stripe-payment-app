import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Order } from "@/models/Order";
import mongoose from "mongoose";

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const user = await User.findById(session.user.id).select("-__v").lean();

    const orderCount = await Order.countDocuments({
      userId: session.user.id,
      status: "completed",
    });

    const totalSpent = await Order.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(session.user.id),
          status: "completed",
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    return NextResponse.json({
      user,
      stats: {
        orderCount,
        totalSpent: totalSpent[0]?.total || 0,
      },
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}
