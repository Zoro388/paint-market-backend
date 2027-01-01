import crypto from "crypto";

import DistributorCart from "../models/DistributorCart.js";
import DistributorProduct from "../models/DistributorProduct.js";
import DistributorOrder from "../models/DistributorOrder.js";
import DistributorPayment from "../models/DistributorPayment.js";

import {
  createNombaCheckout,
  verifyNombaTransaction,
} from "../services/nomba.service.js";

import asyncHandler from "../utils/asyncHandler.js";

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function sameMoney(first, second) {
  return (
    Number.isFinite(Number(first)) &&
    Number.isFinite(Number(second)) &&
    Math.round(Number(first) * 100) ===
      Math.round(Number(second) * 100)
  );
}

// ==========================================
// INITIALIZE DISTRIBUTOR CHECKOUT
// ==========================================

export const distributorInitializeCheckout = asyncHandler(
  async (req, res) => {
    if (!req.user?._id || !req.user?.email) {
      return res.status(401).json({
        success: false,
        message: "Please log in to continue.",
      });
    }

    const cart = await DistributorCart.findOne({
      user: req.user._id,
    });

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your distributor cart is empty.",
      });
    }

    const orderItems = [];
    let subtotal = 0;

    // Always retrieve current product information and prices
    // from the database. Never accept prices from the browser.
    for (const cartItem of cart.items) {
      const productId = cartItem.product?.toString();
      const quantity = Number(cartItem.quantity);

      if (!productId || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({
          success: false,
          message: "Your cart contains an invalid item.",
        });
      }

      const product = await DistributorProduct.findOne({
        _id: productId,
        isActive: true,
      });

      if (!product) {
        return res.status(400).json({
          success: false,
          message: "A product in your cart is no longer available.",
        });
      }

      if (product.stockAvailability !== "available") {
        return res.status(400).json({
          success: false,
          message: `${product.productName} is currently out of stock.`,
        });
      }

      const minimumQuantity = Number(
        product.minimumOrderQuantity || 1
      );

      if (quantity < minimumQuantity) {
        return res.status(400).json({
          success: false,
          message: `${product.productName} requires a minimum order of ${minimumQuantity}.`,
        });
      }

      const unitPrice = Number(product.wholesalePrice);

      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return res.status(400).json({
          success: false,
          message: `${product.productName} has an invalid wholesale price.`,
        });
      }

      const itemSubtotal = roundMoney(unitPrice * quantity);
      subtotal = roundMoney(subtotal + itemSubtotal);

      orderItems.push({
        product: product._id,
        productName: product.productName,
        productCategory: product.productCategory,
        productImage: product.productImages?.[0]?.url || "",
        quantity,
        unitPrice,
        subtotal: itemSubtotal,
      });
    }

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return res.status(400).json({
        success: false,
        message: "The order total is invalid.",
      });
    }

    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      return res.status(500).json({
        success: false,
        message: "FRONTEND_URL is not configured on the server.",
      });
    }

    const orderReference =
      `PDD-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const distributorName = [
      req.user.firstName,
      req.user.lastName,
    ]
      .filter(Boolean)
      .join(" ")
      .trim() || req.user.email;

    let order;
    let payment;

    try {
      order = await DistributorOrder.create({
        distributor: req.user._id,
        distributorName,
        email: req.user.email,
        phoneNumber: req.user.phoneNumber || "",
        orderedProducts: orderItems,
        subtotal,
        totalAmount: subtotal,
        paymentMethod: "nomba",
        paymentStatus: "pending",
        paymentReference: orderReference,
        orderStatus: "pending",
      });

      payment = await DistributorPayment.create({
        distributor: req.user._id,
        order: order._id,
        reference: orderReference,
        amount: subtotal,
        email: req.user.email,
        status: "pending",
        paymentMethod: "nomba",
      });

      const callbackUrl =
        `${frontendUrl.replace(/\/$/, "")}/distributor-dashboard/payment-callback` +
        `?reference=${encodeURIComponent(orderReference)}`;

      const checkout = await createNombaCheckout({
        amount: subtotal,
        customerEmail: req.user.email,
        orderReference,
        callbackUrl,
        metadata: {
          orderId: order._id.toString(),
          paymentType: "distributor_order",
          distributorId: req.user._id.toString(),
        },
      });

      if (!checkout?.checkoutLink) {
        throw new Error("Nomba did not return a valid checkout link.");
      }

      return res.status(200).json({
        success: true,
        message: "Distributor checkout created successfully.",
        checkoutLink: checkout.checkoutLink,
        orderId: order._id,
        reference: orderReference,
        subtotal,
        totalAmount: subtotal,
      });
    } catch (error) {
      console.error(
        "Distributor checkout initialization error:",
        error.response?.data || error.message
      );

      // Keep pending records if Nomba may have received the request.
      // They can be reconciled later using the payment reference.
      return res.status(500).json({
        success: false,
        message:
          error.response?.data?.message ||
          error.message ||
          "Unable to initialize distributor payment.",
        reference: orderReference,
        orderId: order?._id || null,
        paymentId: payment?._id || null,
      });
    }
  }
);

// ==========================================
// VERIFY DISTRIBUTOR PAYMENT
// ==========================================

export const distributorVerifyPayment = asyncHandler(
  async (req, res) => {
    const reference = String(req.body?.reference || "").trim();

    if (
      !reference ||
      !reference.startsWith("PDD-") ||
      reference.length > 100
    ) {
      return res.status(400).json({
        success: false,
        paid: false,
        message: "A valid distributor payment reference is required.",
      });
    }

    const payment = await DistributorPayment.findOne({
      reference,
      distributor: req.user._id,
      paymentMethod: "nomba",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        paid: false,
        message: "Distributor payment record not found.",
      });
    }

    const order = await DistributorOrder.findOne({
      _id: payment.order,
      distributor: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        paid: false,
        message: "Distributor order not found.",
      });
    }

    // Repeated verification must not create duplicate order/payment effects.
    if (payment.status === "success" && order.paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        paid: true,
        message: "This distributor payment has already been confirmed.",
        orderId: order._id,
        reference,
        totalAmount: order.totalAmount,
      });
    }

    const transaction = await verifyNombaTransaction(reference);

    const transactionStatus =
      transaction.transactionDetails?.status;

    const returnedReference =
      transaction.order?.orderReference;

    const paidAmount = Number(transaction.order?.amount);
    const currency = transaction.order?.currency;

    if (
      transactionStatus !== "PAYMENT SUCCESSFUL" ||
      returnedReference !== reference ||
      currency !== "NGN" ||
      !sameMoney(paidAmount, payment.amount)
    ) {
      return res.status(400).json({
        success: false,
        paid: false,
        message:
          "Nomba has not confirmed the exact payment amount for this distributor order.",
      });
    }

    payment.status = "success";
    payment.transactionId =
      transaction.paymentReference ||
      transaction.transactionDetails?.transactionId ||
      reference;
    payment.paidAt = new Date();

    order.paymentStatus = "paid";
    order.orderStatus = "processing";
    order.paidAt = new Date();

    await payment.save();
    await order.save();

    // Only clear this distributor's cart after successful verification.
    try {
      await DistributorCart.updateOne(
        { user: req.user._id },
        { $set: { items: [] } }
      );
    } catch (cartError) {
      console.error(
        "Distributor payment confirmed, but cart clearing failed:",
        cartError.message
      );
    }

    return res.status(200).json({
      success: true,
      paid: true,
      message: "Distributor payment confirmed successfully.",
      orderId: order._id,
      reference,
      totalAmount: order.totalAmount,
    });
  }
);

// ==========================================
// GET DISTRIBUTOR ORDER HISTORY
// ==========================================

export const distributorGetMyOrders = asyncHandler(
  async (req, res) => {
    const orders = await DistributorOrder.find({
      distributor: req.user._id,
    })
      .sort({ createdAt: -1 })
      .select(
        "paymentReference orderedProducts subtotal totalAmount paymentStatus orderStatus paidAt createdAt updatedAt"
      )
      .lean();

    return res.status(200).json({
      success: true,
      orders,
    });
  }
);

// ==========================================
// GET ONE DISTRIBUTOR ORDER
// ==========================================

export const distributorGetMyOrder = asyncHandler(
  async (req, res) => {
    const order = await DistributorOrder.findOne({
      _id: req.params.orderId,
      distributor: req.user._id,
    }).lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Distributor order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  }
);
