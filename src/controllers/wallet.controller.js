
import asyncHandler from "../utils/asyncHandler.js";
import Wallet from "../models/Wallet.js";
import WalletTransaction from "../models/WalletTransaction.js";
import Withdrawal from "../models/Withdrawal.js";

import {
  getOrCreateWallet,
  reserveWithdrawalFunds,
} from "../services/wallet.service.js";

export const getMyWallet = asyncHandler(async (req, res) => {
  const wallet = await getOrCreateWallet(req.user._id);

  return res.status(200).json({
    success: true,
    wallet: {
      id: wallet._id,
      currency: wallet.currency,
      availableBalance: wallet.availableBalance,
      pendingWithdrawalBalance: wallet.pendingWithdrawalBalance,
      lifetimeEarned: wallet.lifetimeEarned,
      lifetimeWithdrawn: wallet.lifetimeWithdrawn,
      lifetimeSpent: wallet.lifetimeSpent,
      isActive: wallet.isActive,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
    },
  });
});

export const getMyWalletTransactions = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const requestedLimit = Number.parseInt(req.query.limit, 10) || 20;
  const limit = Math.min(Math.max(requestedLimit, 1), 100);
  const skip = (page - 1) * limit;

  const wallet = await Wallet.findOne({
    user: req.user._id,
  }).select("_id");

  if (!wallet) {
    return res.status(200).json({
      success: true,
      transactions: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    });
  }

  const filter = {
    user: req.user._id,
    wallet: wallet._id,
  };

  const allowedTypes = [
    "credit",
    "debit",
    "order_reserve",
    "order_release",
    "withdrawal_reserve",
    "withdrawal_release",
    "withdrawal_paid",
    "reversal",
    "admin_adjustment",
  ];

  if (req.query.type) {
    if (!allowedTypes.includes(req.query.type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction type.",
      });
    }

    filter.type = req.query.type;
  }

  const allowedStatuses = [
    "pending",
    "completed",
    "failed",
    "reversed",
  ];

  if (req.query.status) {
    if (!allowedStatuses.includes(req.query.status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction status.",
      });
    }

    filter.status = req.query.status;
  }

  const [transactions, total] = await Promise.all([
    WalletTransaction.find(filter)
      .select(
        "type source amount availableBalanceBefore availableBalanceAfter pendingBalanceBefore pendingBalanceAfter description reference order withdrawal status createdAt"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    WalletTransaction.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    transactions,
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
| REQUEST WITHDRAWAL
|--------------------------------------------------------------------------
| POST /api/wallet/withdrawals
*/

export const requestWalletWithdrawal = asyncHandler(async (req, res) => {
  const { amount, bankName, accountNumber, accountName } = req.body;

  const withdrawal = await reserveWithdrawalFunds({
    userId: req.user._id,
    userRole: req.user.role,
    amount,
    bankName,
    accountNumber,
    accountName,
  });

  return res.status(201).json({
    success: true,
    message:
      "Your withdrawal request has been submitted. Processing usually takes 24–48 hours.",
    withdrawal,
  });
});

/*
|--------------------------------------------------------------------------
| MY WITHDRAWAL HISTORY
|--------------------------------------------------------------------------
| GET /api/wallet/withdrawals
*/

export const getMyWithdrawals = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const requestedLimit = Number.parseInt(req.query.limit, 10) || 20;
  const limit = Math.min(Math.max(requestedLimit, 1), 100);
  const skip = (page - 1) * limit;

  const filter = { user: req.user._id };

  if (req.query.status) {
    if (!["pending", "paid", "rejected"].includes(req.query.status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid withdrawal status.",
      });
    }

    filter.status = req.query.status;
  }

  const [withdrawals, total] = await Promise.all([
    Withdrawal.find(filter)
      .select(
        "amount currency bankName accountNumber accountName status reference adminNote rejectionReason processedAt paidAt paymentReference createdAt"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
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
