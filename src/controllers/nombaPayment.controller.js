// import crypto from "crypto";

// import Order from "../models/Order.js";
// import Payment from "../models/Payment.js";
// import Product from "../models/Product.js";
// import Tool from "../models/Tool.js";

// import {
//   createNombaCheckout,
//   verifyNombaTransaction,
// } from "../services/nomba.service.js";

// import {
//   prepareReferralForOrder,
//   creditReferralBonusForPaidOrder,
// } from "../services/referral.service.js";

// import {
//   sendAdminEmailNotification,
// } from "../services/adminEmailNotification.service.js";

// import {
//   sendOrderConfirmationEmail,
// } from "../services/orderConfirmationEmail.service.js";

// import {
//   getWalletForUser,
//   reserveOrderWalletFunds,
//   finalizeOrderWalletFunds,
//   releaseOrderWalletFunds,
// } from "../services/wallet.service.js";

// // ==========================================
// // EXISTING PAINTDOMAIN DELIVERY POLICY
// // ==========================================

// const DELIVERY_FEE_PER_BUCKET = 7300;
// const ABUJA_STATE = "FCT - Abuja";
// const FREE_DELIVERY_MINIMUM = 50;

// function calculateDeliveryFee(state, bucketCount) {
//   if (
//     state === ABUJA_STATE &&
//     bucketCount >= FREE_DELIVERY_MINIMUM
//   ) {
//     return 0;
//   }

//   return bucketCount * DELIVERY_FEE_PER_BUCKET;
// }

// // ==========================================
// // PRODUCT DISCOUNT CALCULATION
// // ==========================================

// function calculateProductUnitPrice(product) {
//   const originalPrice = Number(product.price);

//   if (!Number.isFinite(originalPrice) || originalPrice <= 0) {
//     throw new Error(`${product.productName} has an invalid price.`);
//   }

//   const discountPercentage = Number(product.discountPercentage);

//   if (
//     product.discountEnabled === true &&
//     Number.isFinite(discountPercentage) &&
//     discountPercentage > 0 &&
//     discountPercentage <= 100
//   ) {
//     const discountedPrice =
//       originalPrice * (1 - discountPercentage / 100);

//     return Math.round(
//       (discountedPrice + Number.EPSILON) * 100
//     ) / 100;
//   }

//   return originalPrice;
// }

// // ==========================================
// // MONEY HELPER
// // ==========================================

// function roundMoney(amount) {
//   return Math.round(
//     (Number(amount) + Number.EPSILON) * 100
//   ) / 100;
// }

// // ==========================================
// // REFERRAL RESULT HELPER
// // ==========================================

// async function processReferralBonus(orderId) {
//   try {
//     return await creditReferralBonusForPaidOrder(orderId);
//   } catch (error) {
//     console.error(
//       "Referral bonus processing failed:",
//       error.message
//     );

//     return null;
//   }
// }

// // ==========================================
// // ORDER EMAIL NOTIFICATIONS
// // ==========================================

// function sendPaidOrderNotifications(order, referralResult, reference) {
//   const subtotal = order.orderedProducts.reduce(
//     (sum, item) => sum + Number(item.subtotal || 0),
//     0
//   );

//   sendAdminEmailNotification({
//     title: "New Paid Customer Order",

//     subtitle:
//       "A customer has successfully completed an order payment.",

//     subject: "New Paid Order - Paint Domain",

//     details: {
//       "Customer Name": order.customerName,
//       "Customer Email": order.email,
//       "Customer Phone": order.phoneNumber,

//       "Delivery Address": order.deliveryAddress,
//       "City": order.city,
//       "State": order.state,

//       "Ordered Items": order.orderedProducts
//         .map(
//           (item) =>
//             `${item.productName} (Qty: ${item.quantity})`
//         )
//         .join(", "),

//       "Subtotal": `₦${Number(subtotal).toLocaleString("en-NG")}`,

//       "Delivery Fee": `₦${Number(
//         order.totalAmount - subtotal
//       ).toLocaleString("en-NG")}`,

//       "Total Amount": `₦${Number(
//         order.totalAmount || 0
//       ).toLocaleString("en-NG")}`,

//       "Wallet Payment": `₦${Number(
//         order.walletPayment?.amount || 0
//       ).toLocaleString("en-NG")}`,

//       "External Payment": `₦${Number(
//         order.externalPaymentAmount || 0
//       ).toLocaleString("en-NG")}`,

//       "Payment Method": order.paymentMethod,
//       "Payment Status": "Paid",

//       "Referral Code": order.referral?.referralCode || "None",

//       "Referral Bonus": referralResult?.credited
//         ? `₦${Number(
//             referralResult.bonusAmount
//           ).toLocaleString("en-NG")}`
//         : "Not credited",

//       "Order Reference":
//         order.paymentReference || reference,
//     },
//   }).catch((error) => {
//     console.error(
//       "Admin order email failed:",
//       error.message
//     );
//   });

//   sendOrderConfirmationEmail(order).catch((error) => {
//     console.error(
//       "Customer order email failed:",
//       error.message
//     );
//   });
// }

// // ==========================================
// // INITIALIZE NOMBA SHOP CHECKOUT
// // ==========================================

// export const initializeNombaPayment = async (req, res) => {
//   let createdOrder = null;
//   let createdPayment = null;
//   let walletReservationCreated = false;

//   try {
//     const {
//       deliveryAddress,
//       state,
//       city,
//       notes,
//       orderedProducts,
//       referralCode,
//       useWallet = false,
//     } = req.body;

//     // ======================================
//     // VALIDATE CUSTOMER AND ORDER DETAILS
//     // ======================================

//     if (
//       !deliveryAddress ||
//       !state ||
//       !city ||
//       !Array.isArray(orderedProducts) ||
//       orderedProducts.length === 0
//     ) {
//       return res.status(400).json({
//         success: false,
//         message:
//           "Please provide your delivery details and cart items.",
//       });
//     }

//     if (!req.user?._id || !req.user?.email) {
//       return res.status(401).json({
//         success: false,
//         message: "Please log in before making payment.",
//       });
//     }

//     let subtotal = 0;
//     let bucketCount = 0;

//     const orderItems = [];

//     // ======================================
//     // PROCESS CART ITEMS
//     // ======================================

//     for (const item of orderedProducts) {
//       const quantity = Number(item.quantity);

//       if (!Number.isInteger(quantity) || quantity < 1) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid item quantity.",
//         });
//       }

//       // ====================================
//       // TOOL ITEMS
//       // ====================================

//       if (item.itemType === "tool" || item.toolId) {
//         if (!item.toolId) {
//           return res.status(400).json({
//             success: false,
//             message: "A valid tool ID is required.",
//           });
//         }

//         const tool = await Tool.findById(item.toolId);

//         if (
//           !tool ||
//           !Number.isFinite(Number(tool.price)) ||
//           Number(tool.price) <= 0
//         ) {
//           return res.status(400).json({
//             success: false,
//             message:
//               "A tool is unavailable or has no valid price.",
//           });
//         }

//         const unitPrice = Number(tool.price);
//         const itemSubtotal = unitPrice * quantity;

//         subtotal += itemSubtotal;

//         orderItems.push({
//           itemType: "tool",
//           tool: tool._id,
//           productName: tool.name,
//           selectedColour: "Default",
//           quantity,
//           unitPrice,
//           subtotal: itemSubtotal,
//         });

//         continue;
//       }

//       // ====================================
//       // PAINT PRODUCT ITEMS
//       // ====================================

//       if (!item.productId) {
//         return res.status(400).json({
//           success: false,
//           message: "A valid product ID is required.",
//         });
//       }

//       const product = await Product.findById(item.productId);

//       if (!product) {
//         return res.status(404).json({
//           success: false,
//           message:
//             "A product in your cart could not be found.",
//         });
//       }

//       if (product.stockAvailability === "out_of_stock") {
//         return res.status(400).json({
//           success: false,
//           message: `${product.productName} is out of stock.`,
//         });
//       }

//       const selectedColour = item.selectedColour || "Default";

//       if (
//         Array.isArray(product.variants) &&
//         product.variants.length > 0 &&
//         !product.variants.some(
//           (variant) =>
//             variant._id.toString() === selectedColour
//         )
//       ) {
//         return res.status(400).json({
//           success: false,
//           message:
//             `The selected colour for ${product.productName} is unavailable.`,
//         });
//       }

//       let unitPrice;

//       try {
//         unitPrice = calculateProductUnitPrice(product);
//       } catch (priceError) {
//         return res.status(400).json({
//           success: false,
//           message: priceError.message,
//         });
//       }

//       const itemSubtotal = unitPrice * quantity;

//       subtotal += itemSubtotal;
//       bucketCount += quantity;

//       orderItems.push({
//         itemType: "product",
//         product: product._id,
//         productName: product.productName,
//         selectedColour,
//         quantity,
//         unitPrice,
//         subtotal: itemSubtotal,
//       });
//     }

//     // ======================================
//     // CALCULATE ORDER TOTAL
//     // ======================================

//     subtotal = roundMoney(subtotal);

//     const deliveryFee = calculateDeliveryFee(
//       state,
//       bucketCount
//     );

//     const totalAmount = roundMoney(
//       subtotal + deliveryFee
//     );

//     if (
//       !Number.isFinite(totalAmount) ||
//       totalAmount <= 0
//     ) {
//       return res.status(400).json({
//         success: false,
//         message: "The order total is invalid.",
//       });
//     }

//     // ======================================
//     // PREPARE REFERRAL INFORMATION
//     // ======================================

//     let referral;

//     try {
//       referral = await prepareReferralForOrder({
//         referralCode,
//         purchaserId: req.user._id,
//         merchandiseSubtotal: subtotal,
//       });
//     } catch (referralError) {
//       return res.status(400).json({
//         success: false,
//         message:
//           referralError.message ||
//           "Unable to validate the referral code.",
//       });
//     }

//     // ======================================
//     // CALCULATE WALLET CONTRIBUTION
//     // ======================================

//     const shouldUseWallet =
//       useWallet === true || useWallet === "true";

//     let walletAmount = 0;
//     let externalPaymentAmount = totalAmount;

//     if (shouldUseWallet) {
//       const wallet = await getWalletForUser(req.user._id);

//       if (!wallet.isActive) {
//         return res.status(400).json({
//           success: false,
//           message: "Your wallet is currently unavailable.",
//         });
//       }

//       walletAmount = roundMoney(
//         Math.min(
//           Number(wallet.availableBalance || 0),
//           totalAmount
//         )
//       );

//       externalPaymentAmount = roundMoney(
//         totalAmount - walletAmount
//       );
//     }

//     // ======================================
//     // CREATE ORDER
//     // ======================================

//     const orderReference = `PD-${crypto.randomUUID()}`;

//     createdOrder = await Order.create({
//       user: req.user._id,

//       customerName:
//         `${req.user.firstName || ""} ${req.user.lastName || ""}`.trim(),

//       customerEmail: req.user.email,
//       email: req.user.email,
//       phoneNumber: req.user.phoneNumber,

//       deliveryAddress,
//       state,
//       city,

//       orderedProducts: orderItems,

//       totalAmount,

//       paymentMethod:
//         externalPaymentAmount > 0 ? "nomba" : "wallet",

//       paymentStatus: "pending",
//       paymentReference: orderReference,
//       orderStatus: "pending",

//       walletPayment: {
//         amount: walletAmount,
//         status: walletAmount > 0 ? "reserved" : "not_used",
//       },

//       externalPaymentAmount,

//       notes: notes || "",

//       referral,
//     });

//     // ======================================
//     // RESERVE WALLET FUNDS
//     // ======================================

//     if (walletAmount > 0) {
//       await reserveOrderWalletFunds({
//         userId: req.user._id,
//         orderId: createdOrder._id,
//         amount: walletAmount,
//       });

//       walletReservationCreated = true;
//     }

//     // ======================================
//     // CREATE PAYMENT RECORD
//     // ======================================

//     createdPayment = await Payment.create({
//       user: req.user._id,
//       order: createdOrder._id,
//       reference: orderReference,

//       amount: externalPaymentAmount,
//       totalOrderAmount: totalAmount,
//       walletAmount,

//       email: req.user.email,

//       status:
//         externalPaymentAmount === 0 ? "success" : "pending",

//       paymentMethod:
//         externalPaymentAmount === 0 ? "wallet" : "nomba",

//       paidAt:
//         externalPaymentAmount === 0 ? new Date() : null,
//     });

//     // ======================================
//     // WALLET-ONLY PAYMENT
//     // ======================================

//     if (externalPaymentAmount === 0) {
//       createdOrder.paymentStatus = "paid";
//       createdOrder.orderStatus = "processing";

//       await createdOrder.save();

//       await finalizeOrderWalletFunds(createdOrder._id);

//       const referralResult =
//         await processReferralBonus(createdOrder._id);

//       sendPaidOrderNotifications(
//         createdOrder,
//         referralResult,
//         orderReference
//       );

//       return res.status(200).json({
//         success: true,
//         paid: true,
//         walletOnly: true,

//         message:
//           "Order paid successfully using your wallet.",

//         orderId: createdOrder._id,
//         reference: orderReference,

//         subtotal,
//         deliveryFee,
//         totalAmount,

//         walletAmount,
//         externalPaymentAmount: 0,

//         referralBonus: referralResult
//           ? {
//               credited: referralResult.credited,
//               alreadyProcessed:
//                 referralResult.alreadyProcessed,
//               amount: referralResult.bonusAmount,
//             }
//           : {
//               credited: false,
//               pendingRetry: true,
//             },
//       });
//     }

//     // ======================================
//     // CREATE NOMBA CHECKOUT
//     // ======================================

//     const frontendUrl = process.env.FRONTEND_URL;

//     if (!frontendUrl) {
//       throw new Error("FRONTEND_URL is not configured.");
//     }

//     const callbackUrl =
//       `${frontendUrl.replace(/\/$/, "")}/checkout/payment-callback` +
//       `?reference=${encodeURIComponent(orderReference)}`;

//     const checkout = await createNombaCheckout({
//       amount: externalPaymentAmount,
//       customerEmail: req.user.email,
//       orderReference,
//       callbackUrl,

//       metadata: {
//         orderId: createdOrder._id.toString(),
//         paymentType: "shop_order",
//         walletAmount: String(walletAmount),
//       },
//     });

//     if (!checkout?.checkoutLink) {
//       throw new Error(
//         "Nomba did not return a valid checkout link."
//       );
//     }

//     return res.status(200).json({
//       success: true,
//       message: "Nomba checkout created successfully.",

//       checkoutLink: checkout.checkoutLink,

//       orderId: createdOrder._id,
//       reference: orderReference,

//       subtotal,
//       deliveryFee,
//       totalAmount,

//       walletAmount,
//       externalPaymentAmount,

//       referral: {
//         referralCode: referral.referralCode,
//         percentage: referral.percentage,
//         bonusAmount: referral.bonusAmount,
//         bonusStatus: referral.bonusStatus,
//       },
//     });
//   } catch (error) {
//     console.error(
//       "Nomba payment initialization error:",
//       error.response?.data || error.message
//     );

//     // ======================================
//     // RELEASE RESERVED WALLET FUNDS
//     // ======================================

//     if (
//       walletReservationCreated &&
//       createdOrder?._id &&
//       createdOrder.paymentStatus === "pending"
//     ) {
//       try {
//         await releaseOrderWalletFunds({
//           orderId: createdOrder._id,
//           reason: "Nomba checkout initialization failed.",
//         });
//       } catch (releaseError) {
//         console.error(
//           "Wallet reservation release failed:",
//           releaseError.message
//         );
//       }
//     }

//     // ======================================
//     // CLEAN UP PENDING RECORDS
//     // ======================================

//     try {
//       if (createdPayment?._id) {
//         await Payment.deleteOne({
//           _id: createdPayment._id,
//           status: "pending",
//         });
//       }

//       if (createdOrder?._id) {
//         await Order.deleteOne({
//           _id: createdOrder._id,
//           paymentStatus: "pending",
//         });
//       }
//     } catch (cleanupError) {
//       console.error(
//         "Nomba checkout cleanup error:",
//         cleanupError.message
//       );
//     }

//     return res.status(500).json({
//       success: false,
//       message:
//         error.response?.data?.message ||
//         error.message ||
//         "Unable to initialize Nomba payment.",
//     });
//   }
// };

// // ==========================================
// // VERIFY NOMBA SHOP PAYMENT
// // ==========================================

// export const verifyNombaPayment = async (req, res) => {
//   try {
//     const reference = String(
//       req.body?.reference || ""
//     ).trim();

//     if (
//       !reference ||
//       !reference.startsWith("PD-") ||
//       reference.length > 100
//     ) {
//       return res.status(400).json({
//         success: false,
//         paid: false,
//         message: "A valid payment reference is required.",
//       });
//     }

//     // ======================================
//     // FIND PAYMENT
//     // ======================================

//     const payment = await Payment.findOne({
//       reference,
//       paymentMethod: "nomba",
//     });

//     if (!payment) {
//       return res.status(404).json({
//         success: false,
//         paid: false,
//         message: "Payment record not found.",
//       });
//     }

//     const order = await Order.findById(payment.order);

//     if (!order) {
//       return res.status(404).json({
//         success: false,
//         paid: false,
//         message: "Order not found.",
//       });
//     }

//     // ======================================
//     // HANDLE REPEATED VERIFICATION
//     // ======================================

//     if (
//       payment.status === "success" &&
//       order.paymentStatus === "paid"
//     ) {
//       // Retry wallet finalization safely if needed.
//       if (Number(order.walletPayment?.amount || 0) > 0) {
//         try {
//           await finalizeOrderWalletFunds(order._id);
//         } catch (walletError) {
//           console.error(
//             "Wallet finalization retry failed:",
//             walletError.message
//           );

//           return res.status(500).json({
//             success: false,
//             paid: true,
//             message:
//               "Payment is confirmed, but wallet processing needs to be retried.",
//           });
//         }
//       }

//       const referralResult =
//         await processReferralBonus(order._id);

//       return res.status(200).json({
//         success: true,
//         paid: true,
//         message: "Payment has already been confirmed.",

//         orderId: order._id,
//         reference,

//         totalAmount: order.totalAmount,

//         walletAmount: Number(
//           order.walletPayment?.amount || 0
//         ),

//         externalPaymentAmount: Number(
//           payment.amount || 0
//         ),

//         referralBonus: referralResult
//           ? {
//               credited: referralResult.credited,
//               alreadyProcessed:
//                 referralResult.alreadyProcessed,
//               amount: referralResult.bonusAmount,
//             }
//           : {
//               credited: false,
//               pendingRetry: true,
//             },
//       });
//     }

//     // ======================================
//     // VERIFY PAYMENT DIRECTLY WITH NOMBA
//     // ======================================

//     const transaction =
//       await verifyNombaTransaction(reference);

//     const transactionStatus =
//       transaction.transactionDetails?.status;

//     const returnedReference =
//       transaction.order?.orderReference;

//     const paidAmount = Number(
//       transaction.order?.amount
//     );

//     const currency =
//       transaction.order?.currency;

//     const expectedPaymentAmount = Number(payment.amount);

//     if (
//       transactionStatus !== "PAYMENT SUCCESSFUL" ||
//       returnedReference !== reference ||
//       currency !== "NGN" ||
//       !Number.isFinite(paidAmount) ||
//       !Number.isFinite(expectedPaymentAmount) ||
//       paidAmount < expectedPaymentAmount
//     ) {
//       return res.status(400).json({
//         success: false,
//         paid: false,
//         message:
//           "Nomba has not confirmed the full external payment for this order.",
//       });
//     }

//     // ======================================
//     // MARK PAYMENT AND ORDER AS PAID
//     // ======================================

//     payment.status = "success";

//     payment.transactionId =
//       transaction.paymentReference ||
//       transaction.transactionDetails?.transactionId ||
//       reference;

//     payment.paidAt = new Date();

//     order.paymentStatus = "paid";
//     order.orderStatus = "processing";

//     await payment.save();
//     await order.save();

//     // ======================================
//     // FINALIZE RESERVED WALLET FUNDS
//     // ======================================

//     if (Number(order.walletPayment?.amount || 0) > 0) {
//       try {
//         await finalizeOrderWalletFunds(order._id);
//       } catch (walletError) {
//         console.error(
//           "Wallet finalization failed after confirmed payment:",
//           walletError.message
//         );

//         return res.status(500).json({
//           success: false,
//           paid: true,
//           message:
//             "Your Nomba payment is confirmed. Wallet processing is being completed; please retry shortly.",
//         });
//       }
//     }

//     // ======================================
//     // CREDIT REFERRAL BONUS
//     // ======================================

//     const referralResult =
//       await processReferralBonus(order._id);

//     if (referralResult?.credited) {
//       console.log(
//         `Referral bonus credited: ₦${referralResult.bonusAmount} for order ${order._id}`
//       );
//     } else if (referralResult?.alreadyProcessed) {
//       console.log(
//         `Referral bonus already processed for order ${order._id}`
//       );
//     }

//     // ======================================
//     // NOTIFY ADMIN AND CUSTOMER
//     // ======================================

//     sendPaidOrderNotifications(
//       order,
//       referralResult,
//       reference
//     );

//     // ======================================
//     // SUCCESS RESPONSE
//     // ======================================

//     return res.status(200).json({
//       success: true,
//       paid: true,

//       message: "Payment verified and order confirmed.",

//       orderId: order._id,
//       reference,

//       totalAmount: order.totalAmount,

//       walletAmount: Number(
//         order.walletPayment?.amount || 0
//       ),

//       externalPaymentAmount: Number(payment.amount || 0),

//       referralBonus: referralResult
//         ? {
//             credited: referralResult.credited,
//             alreadyProcessed:
//               referralResult.alreadyProcessed,
//             amount: referralResult.bonusAmount,
//           }
//         : {
//             credited: false,
//             pendingRetry: true,
//           },
//     });
//   } catch (error) {
//     console.error(
//       "Nomba payment verification error:",
//       error.response?.data || error.message
//     );

//     return res.status(500).json({
//       success: false,
//       paid: false,

//       message:
//         error.response?.data?.message ||
//         error.message ||
//         "Unable to verify Nomba payment.",
//     });
//   }
// };



import crypto from "crypto";

import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import Product from "../models/Product.js";
import Tool from "../models/Tool.js";

import {
  createNombaCheckout,
  verifyNombaTransaction,
} from "../services/nomba.service.js";

import {
  prepareReferralForOrder,
  creditReferralBonusForPaidOrder,
} from "../services/referral.service.js";

import {
  sendAdminEmailNotification,
} from "../services/adminEmailNotification.service.js";

import {
  sendOrderConfirmationEmail,
} from "../services/orderConfirmationEmail.service.js";

import {
  getWalletForUser,
  reserveOrderWalletFunds,
  finalizeOrderWalletFunds,
  releaseOrderWalletFunds,
} from "../services/wallet.service.js";

// ==========================================
// EXISTING PAINTDOMAIN DELIVERY POLICY
// ==========================================

const DELIVERY_FEE_PER_BUCKET = 7300;
const ABUJA_STATE = "FCT - Abuja";
const FREE_DELIVERY_MINIMUM = 50;

function calculateDeliveryFee(
  state,
  bucketCount,
  fulfilmentMethod = "weighbill"
) {
  if (fulfilmentMethod === "pickup") {
    return 0;
  }

  if (
    state === ABUJA_STATE &&
    bucketCount >= FREE_DELIVERY_MINIMUM
  ) {
    return 0;
  }

  return bucketCount * DELIVERY_FEE_PER_BUCKET;
}

// ==========================================
// PRODUCT DISCOUNT CALCULATION
// ==========================================

function calculateProductUnitPrice(product) {
  const originalPrice = Number(product.price);

  if (!Number.isFinite(originalPrice) || originalPrice <= 0) {
    throw new Error(`${product.productName} has an invalid price.`);
  }

  const discountPercentage = Number(product.discountPercentage);

  if (
    product.discountEnabled === true &&
    Number.isFinite(discountPercentage) &&
    discountPercentage > 0 &&
    discountPercentage <= 100
  ) {
    const discountedPrice =
      originalPrice * (1 - discountPercentage / 100);

    return Math.round(
      (discountedPrice + Number.EPSILON) * 100
    ) / 100;
  }

  return originalPrice;
}

// ==========================================
// MONEY HELPER
// ==========================================

function roundMoney(amount) {
  return Math.round(
    (Number(amount) + Number.EPSILON) * 100
  ) / 100;
}

// ==========================================
// REFERRAL RESULT HELPER
// ==========================================

async function processReferralBonus(orderId) {
  try {
    return await creditReferralBonusForPaidOrder(orderId);
  } catch (error) {
    console.error(
      "Referral bonus processing failed:",
      error.message
    );

    return null;
  }
}

// ==========================================
// ORDER EMAIL NOTIFICATIONS
// ==========================================


function sendPaidOrderNotifications(order, referralResult, reference) {
  const subtotal = (order.orderedProducts || []).reduce(
    (sum, item) => sum + Number(item.subtotal || 0),
    0
  );

  const isPickup = order.fulfilmentMethod === "pickup";

  const deliveryFee = isPickup
    ? 0
    : Math.max(0, Number(order.totalAmount || 0) - subtotal);

  const fulfilmentDetails = isPickup
    ? {
        "Fulfilment Method": "Customer Pickup",
        "Pickup Instructions":
          "Customer will collect from the company outlet after Paint Domain confirms the order is ready.",
      }
    : {
        "Fulfilment Method": "Weighbill Delivery",
        "Delivery Address": order.deliveryAddress || "Not provided",
        "City": order.city || "Not provided",
        "State": order.state || "Not provided",
      };

  sendAdminEmailNotification({
    title: "New Paid Customer Order",

    subtitle: isPickup
      ? "A customer has paid for an order and selected Customer Pickup."
      : "A customer has successfully completed an order payment for Weighbill Delivery.",

    subject: "New Paid Order - Paint Domain",

    details: {
      "Customer Name": order.customerName,
      "Customer Email": order.email,
      "Customer Phone": order.phoneNumber,

      ...fulfilmentDetails,

      "Ordered Items": (order.orderedProducts || [])
        .map(
          (item) =>
            `${item.productName} (Qty: ${item.quantity})`
        )
        .join(", "),

      "Subtotal": `₦${Number(subtotal).toLocaleString("en-NG")}`,

      "Delivery Fee": `₦${Number(deliveryFee).toLocaleString("en-NG")}`,

      "Total Amount": `₦${Number(
        order.totalAmount || 0
      ).toLocaleString("en-NG")}`,

      "Wallet Payment": `₦${Number(
        order.walletPayment?.amount || 0
      ).toLocaleString("en-NG")}`,

      "External Payment": `₦${Number(
        order.externalPaymentAmount || 0
      ).toLocaleString("en-NG")}`,

      "Payment Method": order.paymentMethod,
      "Payment Status": "Paid",

      "Referral Code": order.referral?.referralCode || "None",

      "Referral Bonus": referralResult?.credited
        ? `₦${Number(
            referralResult.bonusAmount
          ).toLocaleString("en-NG")}`
        : "Not credited",

      "Order Reference":
        order.paymentReference || reference,
    },
  }).catch((error) => {
    console.error(
      "Admin order email failed:",
      error.message
    );
  });

  sendOrderConfirmationEmail(order).catch((error) => {
    console.error(
      "Customer order email failed:",
      error.message
    );
  });
}

// ==========================================
// INITIALIZE NOMBA SHOP CHECKOUT
// ==========================================

export const initializeNombaPayment = async (req, res) => {
  let createdOrder = null;
  let createdPayment = null;

  let walletReservationCreated = false;

  // This becomes true immediately before contacting Nomba.
  // Once true, an error may represent an uncertain provider outcome.
  let nombaCheckoutRequestStarted = false;

  try {
    const {
      deliveryAddress,
      state,
      city,
      fulfilmentMethod = "weighbill",
      notes,
      orderedProducts,
      referralCode,
      useWallet = false,
    } = req.body;

    // ======================================
    // VALIDATE CUSTOMER AND ORDER DETAILS
    // ======================================

    if (!["pickup", "weighbill"].includes(fulfilmentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid fulfilment method.",
      });
    }

    if (
      fulfilmentMethod === "weighbill" &&
      (!deliveryAddress || !state || !city)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide your delivery details.",
      });
    }

    if (
      !Array.isArray(orderedProducts) ||
      orderedProducts.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    if (!req.user?._id || !req.user?.email) {
      return res.status(401).json({
        success: false,
        message: "Please log in before making payment.",
      });
    }

    let subtotal = 0;
    let bucketCount = 0;

    const orderItems = [];
    // Track MOQ quantities per product, combining different colour variants.
    const moqQuantities = new Map();
    const moqProducts = new Map();

    // ======================================
    // PROCESS CART ITEMS
    // ======================================

    for (const item of orderedProducts) {
      const quantity = Number(item.quantity);

      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid item quantity.",
        });
      }

      // ====================================
      // TOOL ITEMS
      // ====================================

      if (item.itemType === "tool" || item.toolId) {
        if (!item.toolId) {
          return res.status(400).json({
            success: false,
            message: "A valid tool ID is required.",
          });
        }

        const tool = await Tool.findById(item.toolId);

        if (
          !tool ||
          !Number.isFinite(Number(tool.price)) ||
          Number(tool.price) <= 0
        ) {
          return res.status(400).json({
            success: false,
            message:
              "A tool is unavailable or has no valid price.",
          });
        }

        const unitPrice = Number(tool.price);
        const itemSubtotal = unitPrice * quantity;

        subtotal += itemSubtotal;

        orderItems.push({
          itemType: "tool",
          tool: tool._id,
          productName: tool.name,
          selectedColour: "Default",
          quantity,
          unitPrice,
          subtotal: itemSubtotal,
        });

        continue;
      }

      // ====================================
      // PAINT PRODUCT ITEMS
      // ====================================

      if (!item.productId) {
        return res.status(400).json({
          success: false,
          message: "A valid product ID is required.",
        });
      }

      const product = await Product.findById(item.productId);

      if (!product) {
        return res.status(404).json({
          success: false,
          message:
            "A product in your cart could not be found.",
        });
      }

      if (product.stockAvailability === "out_of_stock") {
        return res.status(400).json({
          success: false,
          message: `${product.productName} is out of stock.`,
        });
      }

      const selectedColour = item.selectedColour || "Default";

      if (
        Array.isArray(product.variants) &&
        product.variants.length > 0 &&
        !product.variants.some(
          (variant) =>
            variant._id.toString() === selectedColour
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            `The selected colour for ${product.productName} is unavailable.`,
        });
      }

      // ====================================
      // MINIMUM ORDER QUANTITY TRACKING
      // ====================================

      if (product.moqEnabled) {
        const productKey = product._id.toString();

        moqQuantities.set(
          productKey,
          (moqQuantities.get(productKey) || 0) + quantity
        );

        moqProducts.set(productKey, product);
      }
      let unitPrice;

      try {
        unitPrice = calculateProductUnitPrice(product);
      } catch (priceError) {
        return res.status(400).json({
          success: false,
          message: priceError.message,
        });
      }

      const itemSubtotal = unitPrice * quantity;

      subtotal += itemSubtotal;
      bucketCount += quantity;

      orderItems.push({
        itemType: "product",
        product: product._id,
        productName: product.productName,
        selectedColour,
        quantity,
        unitPrice,
        subtotal: itemSubtotal,
      });
    }

    // ======================================
    // ======================================
    // VALIDATE MINIMUM ORDER QUANTITIES
    // ======================================

    for (const [productKey, totalQuantity] of moqQuantities.entries()) {
      const product = moqProducts.get(productKey);
      const minimum = Number(product.minimumOrderQuantity || 1);

      if (totalQuantity < minimum) {
        const remaining = minimum - totalQuantity;

        return res.status(400).json({
          success: false,
          message: `Minimum order quantity for "${product.productName}" is ${minimum} buckets. Add ${remaining} more bucket(s) to proceed.`,
        });
      }
    }
    // CALCULATE ORDER TOTAL
    // ======================================

    subtotal = roundMoney(subtotal);

    const deliveryFee = calculateDeliveryFee(
      state,
      bucketCount,
      fulfilmentMethod
    );

    const totalAmount = roundMoney(
      subtotal + deliveryFee
    );

    if (
      !Number.isFinite(totalAmount) ||
      totalAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "The order total is invalid.",
      });
    }

    // ======================================
    // PREPARE REFERRAL INFORMATION
    // ======================================

    let referral;

    try {
      referral = await prepareReferralForOrder({
        referralCode,
        purchaserId: req.user._id,
        merchandiseSubtotal: subtotal,
      });
    } catch (referralError) {
      return res.status(400).json({
        success: false,
        message:
          referralError.message ||
          "Unable to validate the referral code.",
      });
    }

    // ======================================
    // CALCULATE WALLET CONTRIBUTION
    // ======================================

    const shouldUseWallet =
      useWallet === true || useWallet === "true";

    let walletAmount = 0;
    let externalPaymentAmount = totalAmount;

    if (shouldUseWallet) {
      const wallet = await getWalletForUser(req.user._id);

      if (!wallet.isActive) {
        return res.status(400).json({
          success: false,
          message: "Your wallet is currently unavailable.",
        });
      }

      walletAmount = roundMoney(
        Math.min(
          Number(wallet.availableBalance || 0),
          totalAmount
        )
      );

      externalPaymentAmount = roundMoney(
        totalAmount - walletAmount
      );
    }

    // ======================================
    // CREATE ORDER
    // ======================================

    const orderReference = `PD-${crypto.randomUUID()}`;

    createdOrder = await Order.create({
      user: req.user._id,

      customerName:
        `${req.user.firstName || ""} ${req.user.lastName || ""}`.trim(),

      customerEmail: req.user.email,
      email: req.user.email,
      phoneNumber: req.user.phoneNumber,

      fulfilmentMethod,

      deliveryAddress:
        fulfilmentMethod === "pickup" ? "" : deliveryAddress,

      state:
        fulfilmentMethod === "pickup" ? "" : state,

      city:
        fulfilmentMethod === "pickup" ? "" : city,

      orderedProducts: orderItems,

      totalAmount,

      paymentMethod:
        externalPaymentAmount > 0 ? "nomba" : "wallet",

      paymentStatus: "pending",
      paymentReference: orderReference,
      orderStatus: "pending",

      walletPayment: {
        amount: walletAmount,
        status: walletAmount > 0 ? "reserved" : "not_used",
      },

      externalPaymentAmount,

      notes: notes || "",

      referral,
    });

    // ======================================
    // RESERVE WALLET FUNDS
    // ======================================

    if (walletAmount > 0) {
      await reserveOrderWalletFunds({
        userId: req.user._id,
        orderId: createdOrder._id,
        amount: walletAmount,
      });

      walletReservationCreated = true;
    }

    // ======================================
    // CREATE PAYMENT RECORD
    // ======================================

    createdPayment = await Payment.create({
      user: req.user._id,
      order: createdOrder._id,
      reference: orderReference,

      amount: externalPaymentAmount,
      totalOrderAmount: totalAmount,
      walletAmount,

      email: req.user.email,

      status:
        externalPaymentAmount === 0 ? "success" : "pending",

      paymentMethod:
        externalPaymentAmount === 0 ? "wallet" : "nomba",

      paidAt:
        externalPaymentAmount === 0 ? new Date() : null,
    });

    // ======================================
    // WALLET-ONLY PAYMENT
    // ======================================

    if (externalPaymentAmount === 0) {
      createdOrder.paymentStatus = "paid";
      createdOrder.orderStatus = "processing";

      await createdOrder.save();

      await finalizeOrderWalletFunds(createdOrder._id);

      const referralResult =
        await processReferralBonus(createdOrder._id);

      sendPaidOrderNotifications(
        createdOrder,
        referralResult,
        orderReference
      );

      return res.status(200).json({
        success: true,
        paid: true,
        walletOnly: true,

        message:
          "Order paid successfully using your wallet.",

        orderId: createdOrder._id,
        reference: orderReference,

        subtotal,
        deliveryFee,
        totalAmount,

        walletAmount,
        externalPaymentAmount: 0,

        referralBonus: referralResult
          ? {
              credited: referralResult.credited,
              alreadyProcessed:
                referralResult.alreadyProcessed,
              amount: referralResult.bonusAmount,
            }
          : {
              credited: false,
              pendingRetry: true,
            },
      });
    }

    // ======================================
    // VALIDATE NOMBA CHECKOUT CONFIGURATION
    // ======================================

    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      throw new Error("FRONTEND_URL is not configured.");
    }

    const callbackUrl =
      `${frontendUrl.replace(/\/$/, "")}/checkout/payment-callback` +
      `?reference=${encodeURIComponent(orderReference)}`;

    // ======================================
    // CREATE NOMBA CHECKOUT
    // ======================================

    // IMPORTANT:
    // From this point, Nomba may accept the request even if
    // our application later experiences a timeout or error.
    // The catch block must therefore preserve the order
    // and wallet reservation if anything fails after this.
    nombaCheckoutRequestStarted = true;

    const checkout = await createNombaCheckout({
      amount: externalPaymentAmount,
      customerEmail: req.user.email,
      orderReference,
      callbackUrl,

      metadata: {
        orderId: createdOrder._id.toString(),
        paymentType: "shop_order",
        walletAmount: String(walletAmount),
      },
    });

    if (!checkout?.checkoutLink) {
      throw new Error(
        "Nomba did not return a valid checkout link."
      );
    }

    return res.status(200).json({
      success: true,
      message: "Nomba checkout created successfully.",

      checkoutLink: checkout.checkoutLink,

      orderId: createdOrder._id,
      reference: orderReference,

      subtotal,
      deliveryFee,
      totalAmount,

      walletAmount,
      externalPaymentAmount,

      referral: {
        referralCode: referral.referralCode,
        percentage: referral.percentage,
        bonusAmount: referral.bonusAmount,
        bonusStatus: referral.bonusStatus,
      },
    });
  } catch (error) {
    console.error(
      "Nomba payment initialization error:",
      error.response?.data || error.message
    );

    // ======================================
    // HANDLE UNCERTAIN NOMBA CHECKOUT
    // ======================================

    if (nombaCheckoutRequestStarted) {
      // Nomba may already have created the checkout.
      //
      // Do not release wallet funds.
      // Do not delete the pending payment.
      // Do not delete the pending order.
      //
      // These records must remain available for
      // transaction reconciliation.

      console.error(
        "Nomba checkout outcome is uncertain. " +
        "Wallet reservation and pending records have been preserved.",
        {
          orderId: createdOrder?._id?.toString(),
          reference: createdOrder?.paymentReference,
        }
      );

      return res.status(202).json({
        success: false,
        pending: true,
        paymentStatus: "pending",
        checkoutStatus: "unknown",

        message:
          "We could not confirm the checkout response from Nomba. " +
          "Your order and wallet reservation have been preserved. " +
          "Please do not initiate another payment for this order. " +
          "Contact support if the checkout link was not displayed.",

        orderId: createdOrder?._id || null,
        reference: createdOrder?.paymentReference || null,
      });
    }

    // ======================================
    // RELEASE RESERVED WALLET FUNDS
    // ONLY BEFORE CONTACTING NOMBA
    // ======================================

    if (
      walletReservationCreated &&
      createdOrder?._id &&
      createdOrder.paymentStatus === "pending"
    ) {
      try {
        await releaseOrderWalletFunds({
          orderId: createdOrder._id,
          reason:
            "Checkout initialization failed before contacting Nomba.",
        });
      } catch (releaseError) {
        console.error(
          "Wallet reservation release failed:",
          releaseError.message
        );
      }
    }

    // ======================================
    // CLEAN UP PENDING RECORDS
    // ONLY BEFORE CONTACTING NOMBA
    // ======================================

    try {
      if (createdPayment?._id) {
        await Payment.deleteOne({
          _id: createdPayment._id,
          status: "pending",
        });
      }

      if (createdOrder?._id) {
        await Order.deleteOne({
          _id: createdOrder._id,
          paymentStatus: "pending",
        });
      }
    } catch (cleanupError) {
      console.error(
        "Nomba checkout cleanup error:",
        cleanupError.message
      );
    }

    return res.status(500).json({
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Unable to initialize Nomba payment.",
    });
  }
};

// ==========================================
// VERIFY NOMBA SHOP PAYMENT
// ==========================================

export const verifyNombaPayment = async (req, res) => {
  try {
    const reference = String(
      req.body?.reference || ""
    ).trim();

    if (
      !reference ||
      !reference.startsWith("PD-") ||
      reference.length > 100
    ) {
      return res.status(400).json({
        success: false,
        paid: false,
        message: "A valid payment reference is required.",
      });
    }

    // ======================================
    // FIND PAYMENT
    // ======================================

    const payment = await Payment.findOne({
      reference,
      paymentMethod: "nomba",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        paid: false,
        message: "Payment record not found.",
      });
    }

    const order = await Order.findById(payment.order);

    if (!order) {
      return res.status(404).json({
        success: false,
        paid: false,
        message: "Order not found.",
      });
    }

    // ======================================
    // HANDLE REPEATED VERIFICATION
    // ======================================

    if (
      payment.status === "success" &&
      order.paymentStatus === "paid"
    ) {
      // Retry wallet finalization safely if needed.
      if (Number(order.walletPayment?.amount || 0) > 0) {
        try {
          await finalizeOrderWalletFunds(order._id);
        } catch (walletError) {
          console.error(
            "Wallet finalization retry failed:",
            walletError.message
          );

          return res.status(500).json({
            success: false,
            paid: true,
            message:
              "Payment is confirmed, but wallet processing needs to be retried.",
          });
        }
      }

      const referralResult =
        await processReferralBonus(order._id);

      return res.status(200).json({
        success: true,
        paid: true,
        message: "Payment has already been confirmed.",

        orderId: order._id,
        reference,

        totalAmount: order.totalAmount,

        walletAmount: Number(
          order.walletPayment?.amount || 0
        ),

        externalPaymentAmount: Number(
          payment.amount || 0
        ),

        referralBonus: referralResult
          ? {
              credited: referralResult.credited,
              alreadyProcessed:
                referralResult.alreadyProcessed,
              amount: referralResult.bonusAmount,
            }
          : {
              credited: false,
              pendingRetry: true,
            },
      });
    }

    // ======================================
    // VERIFY PAYMENT DIRECTLY WITH NOMBA
    // ======================================

    const transaction =
      await verifyNombaTransaction(reference);

    const transactionStatus =
      transaction.transactionDetails?.status;

    const returnedReference =
      transaction.order?.orderReference;

    const paidAmount = Number(
      transaction.order?.amount
    );

    const currency =
      transaction.order?.currency;

    const expectedPaymentAmount = Number(payment.amount);

    if (
      transactionStatus !== "PAYMENT SUCCESSFUL" ||
      returnedReference !== reference ||
      currency !== "NGN" ||
      !Number.isFinite(paidAmount) ||
      !Number.isFinite(expectedPaymentAmount) ||
      paidAmount < expectedPaymentAmount
    ) {
      return res.status(400).json({
        success: false,
        paid: false,
        message:
          "Nomba has not confirmed the full external payment for this order.",
      });
    }

    // ======================================
    // MARK PAYMENT AND ORDER AS PAID
    // ======================================

    payment.status = "success";

    payment.transactionId =
      transaction.paymentReference ||
      transaction.transactionDetails?.transactionId ||
      reference;

    payment.paidAt = new Date();

    order.paymentStatus = "paid";
    order.orderStatus = "processing";

    await payment.save();
    await order.save();

    // ======================================
    // FINALIZE RESERVED WALLET FUNDS
    // ======================================

    if (Number(order.walletPayment?.amount || 0) > 0) {
      try {
        await finalizeOrderWalletFunds(order._id);
      } catch (walletError) {
        console.error(
          "Wallet finalization failed after confirmed payment:",
          walletError.message
        );

        return res.status(500).json({
          success: false,
          paid: true,
          message:
            "Your Nomba payment is confirmed. Wallet processing is being completed; please retry shortly.",
        });
      }
    }

    // ======================================
    // CREDIT REFERRAL BONUS
    // ======================================

    const referralResult =
      await processReferralBonus(order._id);

    if (referralResult?.credited) {
      console.log(
        `Referral bonus credited: ₦${referralResult.bonusAmount} for order ${order._id}`
      );
    } else if (referralResult?.alreadyProcessed) {
      console.log(
        `Referral bonus already processed for order ${order._id}`
      );
    }

    // ======================================
    // NOTIFY ADMIN AND CUSTOMER
    // ======================================

    sendPaidOrderNotifications(
      order,
      referralResult,
      reference
    );

    // ======================================
    // SUCCESS RESPONSE
    // ======================================

    return res.status(200).json({
      success: true,
      paid: true,

      message: "Payment verified and order confirmed.",

      orderId: order._id,
      reference,

      totalAmount: order.totalAmount,

      walletAmount: Number(
        order.walletPayment?.amount || 0
      ),

      externalPaymentAmount: Number(payment.amount || 0),

      referralBonus: referralResult
        ? {
            credited: referralResult.credited,
            alreadyProcessed:
              referralResult.alreadyProcessed,
            amount: referralResult.bonusAmount,
          }
        : {
            credited: false,
            pendingRetry: true,
          },
    });
  } catch (error) {
    console.error(
      "Nomba payment verification error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      success: false,
      paid: false,

      message:
        error.response?.data?.message ||
        error.message ||
        "Unable to verify Nomba payment.",
    });
  }
};
