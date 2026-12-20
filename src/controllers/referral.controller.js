
import asyncHandler from "../utils/asyncHandler.js";
import Order from "../models/Order.js";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";

export const getMyReferralStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userRole = req.user.role;

  const user = await User.findById(userId)
    .select("referralId role")
    .lean();

  const eligibleForReferralBonus = [
    "customer",
    "painter",
  ].includes(userRole);

  const baseFilter = {
    "referral.referredBy": userId,
  };

  const paidFilter = {
    ...baseFilter,
    paymentStatus: "paid",
  };

  const [
    successfulReferralOrders,
    uniqueReferredCustomers,
    pendingReferralOrders,
    earnedResult,
    reversedResult,
    wallet,
  ] = await Promise.all([
    Order.countDocuments(paidFilter),

    Order.distinct("user", paidFilter),

    Order.countDocuments({
      ...baseFilter,
      paymentStatus: "pending",
    }),

    Order.aggregate([
      {
        $match: {
          ...paidFilter,
          "referral.bonusStatus": "credited",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$referral.bonusAmount" },
        },
      },
    ]),

    Order.aggregate([
      {
        $match: {
          ...baseFilter,
          "referral.bonusStatus": "reversed",
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$referral.bonusAmount" },
        },
      },
    ]),

    Wallet.findOne({ user: userId }).lean(),
  ]);

  const totalEarned = earnedResult[0]?.total || 0;
  const totalReversed = reversedResult[0]?.total || 0;

  return res.status(200).json({
    success: true,

    referral: {
      referralId: user?.referralId || "",
      role: userRole,
      eligibleForReferralBonus,

      bonusPercentage:
        userRole === "customer"
          ? 3
          : userRole === "painter"
            ? 5
            : 0,

      uniqueReferredCustomers: uniqueReferredCustomers.length,
      successfulReferralOrders,
      pendingReferralOrders,

      totalEarned,
      totalReversed,

      netReferralEarnings: Math.max(
        0,
        totalEarned - totalReversed
      ),

      availableBalance: wallet?.availableBalance || 0,
      pendingWithdrawalBalance:
        wallet?.pendingWithdrawalBalance || 0,
      lifetimeWithdrawn: wallet?.lifetimeWithdrawn || 0,
      lifetimeSpent: wallet?.lifetimeSpent || 0,
    },
  });
});

export const getMyReferralHistory = asyncHandler(
  async (req, res) => {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const requestedLimit =
      Number.parseInt(req.query.limit, 10) || 20;

    const limit = Math.min(
      Math.max(requestedLimit, 1),
      100
    );

    const skip = (page - 1) * limit;

    const filter = {
      "referral.referredBy": req.user._id,
    };

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .select(
          "customerName orderedProducts totalAmount paymentStatus orderStatus referral createdAt"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Order.countDocuments(filter),
    ]);

    const history = orders.map((order) => ({
      orderId: order._id,
      customerName: order.customerName,
      orderDate: order.createdAt,
      totalAmount: order.totalAmount,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,

      referralCode: order.referral?.referralCode || "",
      bonusPercentage: order.referral?.percentage || 0,
      bonusAmount: order.referral?.bonusAmount || 0,
      bonusStatus:
        order.referral?.bonusStatus || "not_applicable",
      bonusCreditedAt: order.referral?.creditedAt || null,

      itemCount: order.orderedProducts?.length || 0,
    }));

    return res.status(200).json({
      success: true,
      history,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }
);
