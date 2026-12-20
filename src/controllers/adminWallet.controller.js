
import asyncHandler from "../utils/asyncHandler.js";

import User from "../models/User.js";
import Order from "../models/Order.js";
import Wallet from "../models/Wallet.js";
import Withdrawal from "../models/Withdrawal.js";

import {
  markWithdrawalAsPaid,
  rejectWithdrawal,
} from "../services/wallet.service.js";

/*
|--------------------------------------------------------------------------
| ADMIN WITHDRAWAL QUEUE
|--------------------------------------------------------------------------
| GET /api/admin/wallet/withdrawals
*/

export const getAdminWithdrawals = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
    100
  );

  const filter = {};

  if (req.query.status) {
    if (!["pending", "paid", "rejected"].includes(req.query.status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid withdrawal status.",
      });
    }

    filter.status = req.query.status;
  }

  if (req.query.role) {
    if (!["customer", "painter"].includes(req.query.role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account role.",
      });
    }

    filter.userRole = req.query.role;
  }

  const [withdrawals, total] = await Promise.all([
    Withdrawal.find(filter)
      .populate("user", "firstName lastName email phoneNumber role referralId")
      .populate("processedBy", "firstName lastName email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Withdrawal.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    withdrawals,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

/*
|--------------------------------------------------------------------------
| ADMIN MARK WITHDRAWAL AS PAID
|--------------------------------------------------------------------------
| PATCH /api/admin/wallet/withdrawals/:id/pay
*/

export const adminMarkWithdrawalPaid = asyncHandler(async (req, res) => {
  const { paymentReference, adminNote } = req.body;

  if (!String(paymentReference || "").trim()) {
    return res.status(400).json({
      success: false,
      message: "Enter the bank transfer payment reference.",
    });
  }

  const withdrawal = await markWithdrawalAsPaid({
    withdrawalId: req.params.id,
    adminId: req.user._id,
    paymentReference,
    adminNote,
  });

  return res.status(200).json({
    success: true,
    message: "Withdrawal marked as paid.",
    withdrawal,
  });
});

/*
|--------------------------------------------------------------------------
| ADMIN REJECT WITHDRAWAL
|--------------------------------------------------------------------------
| PATCH /api/admin/wallet/withdrawals/:id/reject
*/

export const adminRejectWithdrawal = asyncHandler(async (req, res) => {
  const withdrawal = await rejectWithdrawal({
    withdrawalId: req.params.id,
    adminId: req.user._id,
    reason: req.body.reason,
  });

  return res.status(200).json({
    success: true,
    message: "Withdrawal rejected and funds returned to the user's wallet.",
    withdrawal,
  });
});

/*
|--------------------------------------------------------------------------
| ADMIN REFERRAL MANAGEMENT
|--------------------------------------------------------------------------
| GET /api/admin/wallet/referrals
*/

export const getAdminReferralOverview = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
    100
  );

  const userFilter = {
    role: { $in: ["customer", "painter", "admin"] },
  };

  if (req.query.role) {
    if (!["customer", "painter", "admin"].includes(req.query.role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid referral owner role.",
      });
    }

    userFilter.role = req.query.role;
  }

  if (req.query.search) {
    const search = String(req.query.search).trim();

    userFilter.$or = [
      { firstName: { $regex: search, $options: "i" } },
      { lastName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
      { referralId: { $regex: search, $options: "i" } },
    ];
  }

  const users = await User.find(userFilter)
    .select("firstName lastName email role referralId createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const userIds = users.map((user) => user._id);

  const orderMatch = {
    "referral.referredBy": { $in: userIds },
  };

  if (req.query.from || req.query.to) {
    orderMatch.createdAt = {};

    if (req.query.from) {
      const from = new Date(req.query.from);

      if (Number.isNaN(from.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid start date.",
        });
      }

      orderMatch.createdAt.$gte = from;
    }

    if (req.query.to) {
      const to = new Date(req.query.to);

      if (Number.isNaN(to.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid end date.",
        });
      }

      to.setHours(23, 59, 59, 999);
      orderMatch.createdAt.$lte = to;
    }
  }

  const orderStats = await Order.aggregate([
    { $match: orderMatch },
    {
      $group: {
        _id: "$referral.referredBy",

        successfulOrders: {
          $sum: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, 1, 0],
          },
        },

        referredCustomers: {
          $addToSet: {
            $cond: [
              { $eq: ["$paymentStatus", "paid"] },
              "$user",
              null,
            ],
          },
        },

        totalEarned: {
          $sum: {
            $cond: [
              { $eq: ["$referral.bonusStatus", "credited"] },
              "$referral.bonusAmount",
              0,
            ],
          },
        },

        totalReversed: {
          $sum: {
            $cond: [
              { $eq: ["$referral.bonusStatus", "reversed"] },
              "$referral.bonusAmount",
              0,
            ],
          },
        },
      },
    },
  ]);

  const walletRecords = await Wallet.find({
    user: { $in: userIds },
  }).lean();

  const statsMap = new Map(
    orderStats.map((item) => [
      String(item._id),
      item,
    ])
  );

  const walletMap = new Map(
    walletRecords.map((wallet) => [
      String(wallet.user),
      wallet,
    ])
  );

  let referralOwners = users.map((user) => {
    const stats = statsMap.get(String(user._id)) || {};
    const wallet = walletMap.get(String(user._id)) || {};

    const uniqueCustomers = (stats.referredCustomers || []).filter(Boolean);

    return {
      userId: user._id,
      name: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
      email: user.email,
      role: user.role,
      referralId: user.referralId || "",

      successfulOrders: stats.successfulOrders || 0,
      uniqueReferredCustomers: uniqueCustomers.length,

      totalEarned: stats.totalEarned || 0,
      totalReversed: stats.totalReversed || 0,

      netReferralEarnings: Math.max(
        0,
        (stats.totalEarned || 0) - (stats.totalReversed || 0)
      ),

      availableBalance: wallet.availableBalance || 0,
      pendingWithdrawalBalance: wallet.pendingWithdrawalBalance || 0,
      lifetimeWithdrawn: wallet.lifetimeWithdrawn || 0,
      lifetimeSpent: wallet.lifetimeSpent || 0,
    };
  });

  if (req.query.performance === "orders") {
    referralOwners.sort((a, b) => b.successfulOrders - a.successfulOrders);
  } else if (req.query.performance === "earnings") {
    referralOwners.sort((a, b) => b.totalEarned - a.totalEarned);
  } else if (req.query.performance === "customers") {
    referralOwners.sort(
      (a, b) =>
        b.uniqueReferredCustomers - a.uniqueReferredCustomers
    );
  }

  const total = referralOwners.length;

  referralOwners = referralOwners.slice(
    (page - 1) * limit,
    page * limit
  );

  return res.status(200).json({
    success: true,
    referralOwners,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});
