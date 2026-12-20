
import mongoose from "mongoose";
import Wallet from "../models/Wallet.js";
import WalletTransaction from "../models/WalletTransaction.js";
import Withdrawal from "../models/Withdrawal.js";
import Order from "../models/Order.js";

const generateReference = (prefix) =>
  `${prefix}-${Date.now()}-${new mongoose.Types.ObjectId()}`;

const validateAmount = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Enter a valid amount.");
  }

  return Math.round(value * 100) / 100;
};

const roundMoney = (amount) =>
  Math.round((Number(amount) + Number.EPSILON) * 100) / 100;

export const getOrCreateWallet = async (userId, session = null) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Invalid user account.");
  }

  let query = Wallet.findOne({ user: userId });
  if (session) query = query.session(session);

  const existing = await query;
  if (existing) return existing;

  try {
    const created = await Wallet.create(
      [{ user: userId }],
      session ? { session } : {}
    );
    return created[0];
  } catch (error) {
    if (error.code === 11000) {
      let retry = Wallet.findOne({ user: userId });
      if (session) retry = retry.session(session);

      const wallet = await retry;
      if (wallet) return wallet;
    }

    throw error;
  }
};

export const getWalletForUser = async (userId) =>
  getOrCreateWallet(userId);

/*
|--------------------------------------------------------------------------
| CHECKOUT WALLET RESERVATION
|--------------------------------------------------------------------------
| Deducts the selected wallet contribution from available balance
| immediately. Withdrawal pending balance is never touched.
*/

export const reserveOrderWalletFunds = async ({
  userId,
  orderId,
  amount,
}) => {
  if (
    !mongoose.isValidObjectId(userId) ||
    !mongoose.isValidObjectId(orderId)
  ) {
    throw new Error("Invalid wallet checkout request.");
  }

  const reservationAmount = validateAmount(amount);
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        user: userId,
      }).session(session);

      if (!order) throw new Error("Order not found.");

      if (order.paymentStatus !== "pending") {
        throw new Error("This order is no longer awaiting payment.");
      }

      if (
        order.walletPayment?.status === "reserved" ||
        order.walletPayment?.status === "deducted"
      ) {
        throw new Error("Wallet funds have already been applied to this order.");
      }

      const wallet = await getOrCreateWallet(userId, session);

      if (!wallet.isActive) {
        throw new Error("Your wallet is currently unavailable.");
      }

      const previousWallet = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          user: userId,
          isActive: true,
          availableBalance: { $gte: reservationAmount },
        },
        {
          $inc: {
            availableBalance: -reservationAmount,
          },
        },
        {
          new: false,
          session,
        }
      );

      if (!previousWallet) {
        throw new Error("Insufficient available wallet balance.");
      }

      const now = new Date();

      order.walletPayment = {
        amount: reservationAmount,
        status: "reserved",
        reservedAt: now,
        expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
        deductedAt: null,
        releasedAt: null,
      };

      await order.save({ session });

      await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            user: userId,
            type: "order_reserve",
            source: "order_payment",
            amount: reservationAmount,
            availableBalanceBefore: previousWallet.availableBalance,
            availableBalanceAfter: roundMoney(
              previousWallet.availableBalance - reservationAmount
            ),
            pendingBalanceBefore: previousWallet.pendingWithdrawalBalance,
            pendingBalanceAfter: previousWallet.pendingWithdrawalBalance,
            description: `Wallet funds reserved for order ${order._id}.`,
            reference: order.paymentReference || `ORDER-${order._id}`,
            idempotencyKey: `order-wallet-reserve-${order._id}`,
            order: order._id,
            status: "pending",
          },
        ],
        { session }
      );

      result = {
        amount: reservationAmount,
        availableBalance: roundMoney(
          previousWallet.availableBalance - reservationAmount
        ),
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
};

/*
|--------------------------------------------------------------------------
| FINALIZE CHECKOUT WALLET RESERVATION
|--------------------------------------------------------------------------
| Called only after the order is confirmed paid.
*/

export const finalizeOrderWalletFunds = async (orderId) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order.");
  }

  const session = await mongoose.startSession();
  let result = { finalized: false, amount: 0 };

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);

      if (!order) throw new Error("Order not found.");

      const amount = roundMoney(order.walletPayment?.amount || 0);

      if (amount <= 0) {
        result = { finalized: false, amount: 0 };
        return;
      }

      if (order.walletPayment.status === "deducted") {
        result = { finalized: false, amount };
        return;
      }

      if (order.walletPayment.status !== "reserved") {
        throw new Error("No active wallet reservation exists for this order.");
      }

      if (order.paymentStatus !== "paid") {
        throw new Error("Cannot finalize wallet funds before payment confirmation.");
      }

      const wallet = await Wallet.findOne({ user: order.user }).session(session);

      if (!wallet) throw new Error("Wallet not found.");

      const updatedWallet = await Wallet.findOneAndUpdate(
        { _id: wallet._id, user: order.user },
        { $inc: { lifetimeSpent: amount } },
        { new: true, session }
      );

      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          "walletPayment.status": "reserved",
          paymentStatus: "paid",
        },
        {
          $set: {
            "walletPayment.status": "deducted",
            "walletPayment.deductedAt": new Date(),
          },
        },
        { new: true, session }
      );

      if (!updatedOrder) {
        throw new Error("Wallet reservation was already processed.");
      }

      await WalletTransaction.updateOne(
        {
          idempotencyKey: `order-wallet-reserve-${order._id}`,
          status: "pending",
        },
        {
          $set: {
            status: "completed",
            description: `Wallet payment completed for order ${order._id}.`,
          },
        },
        { session }
      );

      result = { finalized: true, amount };
    });

    return result;
  } finally {
    await session.endSession();
  }
};

/*
|--------------------------------------------------------------------------
| RELEASE CHECKOUT WALLET RESERVATION
|--------------------------------------------------------------------------
| Only call after a confirmed terminal payment failure/cancellation.
| Do not call for a timeout or an unknown Nomba status.
*/

export const releaseOrderWalletFunds = async ({
  orderId,
  reason = "Order payment was not completed.",
}) => {
  if (!mongoose.isValidObjectId(orderId)) {
    throw new Error("Invalid order.");
  }

  const session = await mongoose.startSession();
  let result = { released: false, amount: 0 };

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);

      if (!order) throw new Error("Order not found.");

      const amount = roundMoney(order.walletPayment?.amount || 0);

      if (amount <= 0 || order.walletPayment.status === "released") {
        result = { released: false, amount: 0 };
        return;
      }

      if (order.walletPayment.status !== "reserved") {
        throw new Error("Only reserved wallet funds can be released.");
      }

      const wallet = await Wallet.findOne({ user: order.user }).session(session);

      if (!wallet) throw new Error("Wallet not found.");

      const previousWallet = await Wallet.findOneAndUpdate(
        { _id: wallet._id, user: order.user },
        { $inc: { availableBalance: amount } },
        { new: false, session }
      );

      if (!previousWallet) {
        throw new Error("Unable to return wallet funds.");
      }

      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          "walletPayment.status": "reserved",
        },
        {
          $set: {
            "walletPayment.status": "released",
            "walletPayment.releasedAt": new Date(),
          },
        },
        { new: true, session }
      );

      if (!updatedOrder) {
        throw new Error("Wallet reservation was already processed.");
      }

      await WalletTransaction.updateOne(
        {
          idempotencyKey: `order-wallet-reserve-${order._id}`,
        },
        { $set: { status: "reversed" } },
        { session }
      );

      await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            user: order.user,
            type: "order_release",
            source: "order_payment",
            amount,
            availableBalanceBefore: previousWallet.availableBalance,
            availableBalanceAfter: roundMoney(
              previousWallet.availableBalance + amount
            ),
            pendingBalanceBefore: previousWallet.pendingWithdrawalBalance,
            pendingBalanceAfter: previousWallet.pendingWithdrawalBalance,
            description: String(reason),
            reference: order.paymentReference || `ORDER-${order._id}`,
            idempotencyKey: `order-wallet-release-${order._id}`,
            order: order._id,
            status: "completed",
          },
        ],
        { session }
      );

      result = { released: true, amount };
    });

    return result;
  } finally {
    await session.endSession();
  }
};

/*
|--------------------------------------------------------------------------
| WITHDRAWAL FUNCTIONS
|--------------------------------------------------------------------------
*/

export const reserveWithdrawalFunds = async ({
  userId,
  userRole,
  amount,
  bankName,
  accountNumber,
  accountName,
}) => {
  if (!["customer", "painter"].includes(userRole)) {
    throw new Error("Only customers and painters can request withdrawals.");
  }

  const withdrawalAmount = validateAmount(amount);

  const cleanBankName = String(bankName || "").trim();
  const cleanAccountNumber = String(accountNumber || "").trim();
  const cleanAccountName = String(accountName || "").trim();

  if (!cleanBankName || !cleanAccountNumber || !cleanAccountName) {
    throw new Error("Complete all bank account details.");
  }

  if (!/^\d{10}$/.test(cleanAccountNumber)) {
    throw new Error("Enter a valid 10-digit Nigerian bank account number.");
  }

  const session = await mongoose.startSession();
  let createdWithdrawal;

  try {
    await session.withTransaction(async () => {
      const wallet = await getOrCreateWallet(userId, session);

      if (!wallet.isActive) {
        throw new Error("Your wallet is currently unavailable.");
      }

      const previousWallet = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          user: userId,
          isActive: true,
          availableBalance: { $gte: withdrawalAmount },
        },
        {
          $inc: {
            availableBalance: -withdrawalAmount,
            pendingWithdrawalBalance: withdrawalAmount,
          },
        },
        { new: false, session }
      );

      if (!previousWallet) {
        throw new Error("Insufficient available wallet balance.");
      }

      const reference = generateReference("WD");

      const [withdrawal] = await Withdrawal.create(
        [
          {
            user: userId,
            wallet: wallet._id,
            userRole,
            amount: withdrawalAmount,
            bankName: cleanBankName,
            accountNumber: cleanAccountNumber,
            accountName: cleanAccountName,
            reference,
            status: "pending",
          },
        ],
        { session }
      );

      await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            user: userId,
            type: "withdrawal_reserve",
            source: "withdrawal",
            amount: withdrawalAmount,
            availableBalanceBefore: previousWallet.availableBalance,
            availableBalanceAfter: roundMoney(
              previousWallet.availableBalance - withdrawalAmount
            ),
            pendingBalanceBefore: previousWallet.pendingWithdrawalBalance,
            pendingBalanceAfter: roundMoney(
              previousWallet.pendingWithdrawalBalance + withdrawalAmount
            ),
            description: "Funds reserved for withdrawal request.",
            reference,
            idempotencyKey: `withdrawal-reserve-${withdrawal._id}`,
            withdrawal: withdrawal._id,
            status: "completed",
          },
        ],
        { session }
      );

      createdWithdrawal = withdrawal;
    });

    return createdWithdrawal;
  } finally {
    await session.endSession();
  }
};

export const rejectWithdrawal = async ({
  withdrawalId,
  adminId,
  reason,
}) => {
  if (!mongoose.isValidObjectId(withdrawalId)) {
    throw new Error("Invalid withdrawal request.");
  }

  const rejectionReason = String(reason || "").trim();

  if (!rejectionReason) {
    throw new Error("Provide a reason for rejecting this withdrawal.");
  }

  const session = await mongoose.startSession();
  let rejectedWithdrawal;

  try {
    await session.withTransaction(async () => {
      const withdrawal = await Withdrawal.findOne({
        _id: withdrawalId,
        status: "pending",
      }).session(session);

      if (!withdrawal) {
        throw new Error("Withdrawal not found or already processed.");
      }

      const wallet = await Wallet.findById(withdrawal.wallet).session(session);

      if (!wallet) throw new Error("Wallet not found.");

      const previousWallet = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          pendingWithdrawalBalance: { $gte: withdrawal.amount },
        },
        {
          $inc: {
            pendingWithdrawalBalance: -withdrawal.amount,
            availableBalance: withdrawal.amount,
          },
        },
        { new: false, session }
      );

      if (!previousWallet) {
        throw new Error("Unable to release reserved withdrawal funds.");
      }

      const updatedWithdrawal = await Withdrawal.findOneAndUpdate(
        { _id: withdrawal._id, status: "pending" },
        {
          $set: {
            status: "rejected",
            rejectionReason,
            processedBy: adminId,
            processedAt: new Date(),
          },
        },
        { new: true, session }
      );

      if (!updatedWithdrawal) {
        throw new Error("Withdrawal was already processed.");
      }

      await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            user: withdrawal.user,
            type: "withdrawal_release",
            source: "withdrawal",
            amount: withdrawal.amount,
            availableBalanceBefore: previousWallet.availableBalance,
            availableBalanceAfter: roundMoney(
              previousWallet.availableBalance + withdrawal.amount
            ),
            pendingBalanceBefore: previousWallet.pendingWithdrawalBalance,
            pendingBalanceAfter: roundMoney(
              previousWallet.pendingWithdrawalBalance - withdrawal.amount
            ),
            description: `Withdrawal rejected: ${rejectionReason}`,
            reference: withdrawal.reference,
            idempotencyKey: `withdrawal-release-${withdrawal._id}`,
            withdrawal: withdrawal._id,
            status: "completed",
          },
        ],
        { session }
      );

      rejectedWithdrawal = updatedWithdrawal;
    });

    return rejectedWithdrawal;
  } finally {
    await session.endSession();
  }
};

export const markWithdrawalAsPaid = async ({
  withdrawalId,
  adminId,
  paymentReference = "",
  adminNote = "",
}) => {
  if (!mongoose.isValidObjectId(withdrawalId)) {
    throw new Error("Invalid withdrawal request.");
  }

  const session = await mongoose.startSession();
  let paidWithdrawal;

  try {
    await session.withTransaction(async () => {
      const withdrawal = await Withdrawal.findOne({
        _id: withdrawalId,
        status: "pending",
      }).session(session);

      if (!withdrawal) {
        throw new Error("Withdrawal not found or already processed.");
      }

      const wallet = await Wallet.findById(withdrawal.wallet).session(session);

      if (!wallet) throw new Error("Wallet not found.");

      const previousWallet = await Wallet.findOneAndUpdate(
        {
          _id: wallet._id,
          pendingWithdrawalBalance: { $gte: withdrawal.amount },
        },
        {
          $inc: {
            pendingWithdrawalBalance: -withdrawal.amount,
            lifetimeWithdrawn: withdrawal.amount,
          },
        },
        { new: false, session }
      );

      if (!previousWallet) {
        throw new Error("Unable to complete withdrawal balance update.");
      }

      const cleanPaymentReference = String(paymentReference || "").trim();

      const updatedWithdrawal = await Withdrawal.findOneAndUpdate(
        { _id: withdrawal._id, status: "pending" },
        {
          $set: {
            status: "paid",
            processedBy: adminId,
            processedAt: new Date(),
            paidAt: new Date(),
            paymentReference: cleanPaymentReference,
            adminNote: String(adminNote || "").trim(),
          },
        },
        { new: true, session }
      );

      if (!updatedWithdrawal) {
        throw new Error("Withdrawal was already processed.");
      }

      await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            user: withdrawal.user,
            type: "withdrawal_paid",
            source: "withdrawal",
            amount: withdrawal.amount,
            availableBalanceBefore: previousWallet.availableBalance,
            availableBalanceAfter: previousWallet.availableBalance,
            pendingBalanceBefore: previousWallet.pendingWithdrawalBalance,
            pendingBalanceAfter: roundMoney(
              previousWallet.pendingWithdrawalBalance - withdrawal.amount
            ),
            description: "Withdrawal paid by administrator.",
            reference: withdrawal.reference,
            idempotencyKey: `withdrawal-paid-${withdrawal._id}`,
            withdrawal: withdrawal._id,
            status: "completed",
            metadata: { paymentReference: cleanPaymentReference },
          },
        ],
        { session }
      );

      paidWithdrawal = updatedWithdrawal;
    });

    return paidWithdrawal;
  } finally {
    await session.endSession();
  }
};
