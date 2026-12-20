import mongoose from "mongoose";

const walletSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    currency: {
      type: String,
      default: "NGN",
      uppercase: true,
      trim: true,
    },

    // Funds available for spending or withdrawal.
    availableBalance: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Funds reserved for withdrawal requests awaiting admin action.
    pendingWithdrawalBalance: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Lifetime referral and other wallet credits.
    lifetimeEarned: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Lifetime successful withdrawals.
    lifetimeWithdrawn: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Lifetime wallet payments for orders.
    lifetimeSpent: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Wallet = mongoose.model("Wallet", walletSchema);

export default Wallet;