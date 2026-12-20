
import mongoose from "mongoose";

const walletTransactionSchema = new mongoose.Schema(
  {
    wallet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      required: true,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: [
        "credit",
        "debit",
        "order_reserve",
        "order_release",
        "withdrawal_reserve",
        "withdrawal_release",
        "withdrawal_paid",
        "reversal",
        "admin_adjustment",
      ],
      required: true,
    },

    source: {
      type: String,
      enum: [
        "referral",
        "order_payment",
        "withdrawal",
        "refund",
        "admin",
        "system",
      ],
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    availableBalanceBefore: {
      type: Number,
      required: true,
      min: 0,
    },

    availableBalanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },

    pendingBalanceBefore: {
      type: Number,
      default: 0,
      min: 0,
    },

    pendingBalanceAfter: {
      type: Number,
      default: 0,
      min: 0,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    reference: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
      sparse: true,
      unique: true,
    },

    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      index: true,
    },

    withdrawal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Withdrawal",
      default: null,
      index: true,
    },

    relatedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    status: {
      type: String,
      enum: ["pending", "completed", "failed", "reversed"],
      default: "completed",
      index: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

walletTransactionSchema.index({ user: 1, createdAt: -1 });
walletTransactionSchema.index({ wallet: 1, createdAt: -1 });

const WalletTransaction = mongoose.model(
  "WalletTransaction",
  walletTransactionSchema
);

export default WalletTransaction;
