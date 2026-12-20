
import mongoose from "mongoose";

import User from "../models/User.js";
import Order from "../models/Order.js";
import Wallet from "../models/Wallet.js";
import WalletTransaction from "../models/WalletTransaction.js";
import { getOrCreateWallet } from "./wallet.service.js";

const REFERRAL_PERCENTAGES = {
  customer: 3,
  painter: 5,
};

const roundMoney = (amount) =>
  Math.round((Number(amount) + Number.EPSILON) * 100) / 100;

/**
 * Validates a referral code and prepares referral information
 * to be saved on a new order.
 *
 * merchandiseSubtotal must be calculated by the backend.
 * Delivery charges must be excluded.
 */
export const prepareReferralForOrder = async ({
  referralCode,
  purchaserId,
  merchandiseSubtotal,
}) => {
  const code = String(referralCode || "").trim().toUpperCase();

  if (!code) {
    return {
      referralCode: "",
      referredBy: null,
      referrerRole: null,
      percentage: 0,
      bonusAmount: 0,
      bonusStatus: "not_applicable",
      creditedAt: null,
    };
  }

  if (!/^[A-Z]{5}$/.test(code)) {
    throw new Error("Enter a valid 5-letter referral code.");
  }

  if (!mongoose.isValidObjectId(purchaserId)) {
    throw new Error("Invalid purchaser account.");
  }

  const subtotal = Number(merchandiseSubtotal);

  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new Error("Invalid order subtotal for referral calculation.");
  }

  const referrer = await User.findOne({
    referralId: code,
  }).select("_id referralId role");

  if (!referrer) {
    throw new Error("This referral code does not exist.");
  }

  if (String(referrer._id) === String(purchaserId)) {
    throw new Error("You cannot use your own referral code.");
  }

  const referrerRole = String(referrer.role || "").toLowerCase();

  // Admin referral codes are not eligible for bonuses.
  if (!Object.prototype.hasOwnProperty.call(
    REFERRAL_PERCENTAGES,
    referrerRole
  )) {
    throw new Error(
      "This referral code is not eligible for referral rewards."
    );
  }

  const percentage = REFERRAL_PERCENTAGES[referrerRole];

  const bonusAmount = roundMoney(
    subtotal * (percentage / 100)
  );

  return {
    referralCode: code,
    referredBy: referrer._id,
    referrerRole,
    percentage,
    bonusAmount,
    bonusStatus: bonusAmount > 0 ? "pending" : "not_applicable",
    creditedAt: null,
  };
};

/**
 * Credits the referral owner's wallet after an order
 * has been successfully paid.
 *
 * Uses a MongoDB transaction to ensure:
 * 1. The order bonus is claimed only once.
 * 2. The wallet is credited.
 * 3. The wallet transaction is recorded.
 *
 * All three operations succeed or fail together.
 */
export const creditReferralBonusForPaidOrder = async (orderId) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order ID.");
  }

  const session = await mongoose.startSession();

  let result = {
    credited: false,
    alreadyProcessed: false,
    bonusAmount: 0,
  };

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);

      if (!order) {
        throw new Error("Order not found.");
      }

      if (order.paymentStatus !== "paid") {
        throw new Error(
          "Referral bonus cannot be credited before payment."
        );
      }

      const referral = order.referral || {};

      const bonusAmount = roundMoney(referral.bonusAmount || 0);

      if (
        !referral.referredBy ||
        !Number.isFinite(bonusAmount) ||
        bonusAmount <= 0
      ) {
        result = {
          credited: false,
          alreadyProcessed: false,
          bonusAmount: 0,
        };

        return;
      }

      if (referral.bonusStatus === "credited") {
        result = {
          credited: false,
          alreadyProcessed: true,
          bonusAmount,
        };

        return;
      }

      if (referral.bonusStatus !== "pending") {
        result = {
          credited: false,
          alreadyProcessed: true,
          bonusAmount,
        };

        return;
      }

      // Confirm the referrer still exists.
      const referrer = await User.findById(
        referral.referredBy
      )
        .select("_id role")
        .session(session);

      if (
        !referrer ||
        !["customer", "painter"].includes(
          String(referrer.role || "").toLowerCase()
        )
      ) {
        throw new Error("Referral owner is unavailable or ineligible.");
      }

      // Get or create the referral owner's wallet.
      const wallet = await getOrCreateWallet(
        referral.referredBy,
        session
      );

      if (!wallet || !wallet.isActive) {
        throw new Error("Referral owner's wallet is unavailable.");
      }

      // Atomically claim this order's referral bonus.
      // A repeated callback cannot claim an already credited bonus.
      const claimedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentStatus: "paid",
          "referral.bonusStatus": "pending",
          "referral.referredBy": referral.referredBy,
          "referral.bonusAmount": referral.bonusAmount,
        },
        {
          $set: {
            "referral.bonusStatus": "credited",
            "referral.creditedAt": new Date(),
          },
        },
        {
          new: true,
          session,
        }
      );

      if (!claimedOrder) {
        result = {
          credited: false,
          alreadyProcessed: true,
          bonusAmount,
        };

        return;
      }

      // Atomically add the bonus to the wallet.
      const updatedWallet = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          user: referral.referredBy,
          isActive: true,
        },
        {
          $inc: {
            availableBalance: bonusAmount,
            lifetimeEarned: bonusAmount,
          },
        },
        {
          new: false,
          session,
        }
      );

      if (!updatedWallet) {
        throw new Error("Unable to update referral wallet.");
      }

      // Record the wallet credit in the transaction ledger.
      await WalletTransaction.create(
        [
          {
            wallet: updatedWallet._id,
            user: referral.referredBy,
            type: "credit",
            source: "referral",
            amount: bonusAmount,

            availableBalanceBefore:
              updatedWallet.availableBalance,

            availableBalanceAfter: roundMoney(
              updatedWallet.availableBalance + bonusAmount
            ),

            pendingBalanceBefore:
              updatedWallet.pendingWithdrawalBalance,

            pendingBalanceAfter:
              updatedWallet.pendingWithdrawalBalance,

            description: `Referral reward for order ${order._id}`,

            reference: `REF-${order._id}`,

            idempotencyKey: `referral-order-${order._id}`,

            order: order._id,
            relatedUser: order.user,

            status: "completed",

            metadata: {
              referralCode: referral.referralCode,
              percentage: referral.percentage,
              referrerRole: referral.referrerRole,
            },
          },
        ],
        { session }
      );

      result = {
        credited: true,
        alreadyProcessed: false,
        bonusAmount,
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
};
