
import dotenv from "dotenv";

dotenv.config();

import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import leadRoutes from "./routes/lead.routes.js";
import newsletterRoutes from "./routes/newsletter.routes.js";
import painterRequestRoutes from "./routes/painterRequest.routes.js";
import siteEstimatorRoutes from "./routes/siteEstimator.routes.js";
import portfolioRoutes from "./routes/portfolio.routes.js";
import blogRoutes from "./routes/blog.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import toolRoutes from "./routes/tool.routes.js";
import mediaRoutes from "./routes/media.routes.js";

import {
  cloudinaryEagerWebhook,
} from "./controllers/media.migration.controller.js";

import siteSettingsRoutes from "./routes/siteSettings.routes.js";
import masterDataRoutes from "./routes/masterData.routes.js";
import painterRoutes from "./routes/painter.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import heroSliderRoutes from "./routes/heroSlider.routes.js";
import checkoutRoutes from "./routes/checkout.routes.js";
import frontendPaymentRoutes from "./routes/frontendPayment.routes.js";
// import paintingEstimatorRoutes from "./routes/paintingEstimator.routes.js";
import paintingEstimatorRoutes from "./routes/paintingEstimator.routes.js";
import inspectionBookingRoutes from "./routes/inspectionBooking.routes.js";
import qrCodeRoutes from "./routes/qrCode.routes.js";
import nombaPaymentRoutes from "./routes/nombaPayment.routes.js";

import walletRoutes from "./routes/wallet.routes.js";
import referralRoutes from "./routes/referral.routes.js";

import adminWalletRoutes from "./routes/adminWallet.routes.js";

import distributorRoutes from "./routes/distributor.routes.js";
import distributorProductRoutes from "./routes/distributorProduct.routes.js";
import distributorShopRoutes from "./routes/distributorShop.routes.js";
import distributorCartRoutes from "./routes/distributorCart.routes.js";
import distributorOrderRoutes from "./routes/distributorOrder.routes.js";
/*
|--------------------------------------------------------------------------
| PAYSTACK WEBHOOK
|--------------------------------------------------------------------------
*/

// import {
//   paystackWebhook,
// } from "./controllers/payment.controller.js";

import notFoundMiddleware from "./middleware/notFound.middleware.js";
import errorMiddleware from "./middleware/error.middleware.js";

const app = express();

/*
|--------------------------------------------------------------------------
| CLOUDINARY ASYNC VIDEO WEBHOOK
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This MUST come before express.json().
|
| Cloudinary signature verification requires
| the original raw request body.
|
*/

app.post(
  "/api/media/cloudinary-eager-webhook",
  express.raw({
    type: "application/json",
  }),
  cloudinaryEagerWebhook
);

/*
|--------------------------------------------------------------------------
| PAYSTACK WEBHOOK
|--------------------------------------------------------------------------
|
| IMPORTANT:
| This MUST come before express.json()
| when Paystack webhook is enabled.
|
*/

// app.post(

//   "/api/payments/webhook",

//   express.raw({
//     type: "application/json",
//   }),

//   paystackWebhook

// );

/*
|--------------------------------------------------------------------------
| BODY PARSERS
|--------------------------------------------------------------------------
*/

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
*/

const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  "https://paintdomain.com",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

/*
|--------------------------------------------------------------------------
| SECURITY
|--------------------------------------------------------------------------
*/

app.use(
  helmet()
);

app.use(
  compression()
);

app.use(
  cookieParser()
);

/*
|--------------------------------------------------------------------------
| LOGGER
|--------------------------------------------------------------------------
*/

app.use(
  morgan("dev")
);

/*
|--------------------------------------------------------------------------
| HEALTH CHECK
|--------------------------------------------------------------------------
*/

app.get(
  "/",
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Paint Market API Running ðŸš€",
    });
  }
);

/*
|--------------------------------------------------------------------------
| ROUTES
|--------------------------------------------------------------------------
*/

app.use(
  "/api/auth",
  authRoutes
);

app.use(
  "/api/users",
  userRoutes
);

app.use(
  "/api/painting-estimator",
  paintingEstimatorRoutes
);

app.use(
  "/api/inspection-bookings",
  inspectionBookingRoutes
);

app.use(
  "/api/products",
  productRoutes
);

app.use(
  "/api/orders",
  orderRoutes
);

app.use(
  "/api/payments",
  paymentRoutes
);

app.use(
  "/api/leads",
  leadRoutes
);

app.use(
  "/api/newsletter",
  newsletterRoutes
);

app.use(
  "/api/painter-requests",
  painterRequestRoutes
);

app.use(
  "/api/site-estimator",
  siteEstimatorRoutes
);

app.use(
  "/api/portfolio",
  portfolioRoutes
);

app.use(
  "/api/blogs",
  blogRoutes
);

app.use(
  "/api/contact",
  contactRoutes
);

app.use(
  "/api/cart",
  cartRoutes
);

app.use(
  "/api/admin/distributors",
  distributorRoutes
);

app.use(
  "/api/admin/distributor-products",
  distributorProductRoutes
);
app.use(
  "/api/distributor-shop",
  distributorShopRoutes
);

app.use(
  "/api/admin",
  adminRoutes
);

app.use(
  "/api/tools",
  toolRoutes
);

app.use(
  "/api/media",
  mediaRoutes
);

app.use(
  "/api/settings",
  siteSettingsRoutes
);

app.use(
  "/api/reviews",
  reviewRoutes
);

app.use(
  "/api/master-data",
  masterDataRoutes
);

app.use(
  "/api/hero",
  heroSliderRoutes
);

app.use(
  "/api/painters",
  painterRoutes
);

app.use(
  "/api/checkout",
  checkoutRoutes
);

app.use(
  "/api",
  frontendPaymentRoutes
);

app.use(
  "/api/qr-codes",
  qrCodeRoutes
);



app.use("/api/payments/nomba", nombaPaymentRoutes);
app.use("/api/distributor/cart", distributorCartRoutes);
app.use("/api/distributor/orders", distributorOrderRoutes);



// app.use("/api/payments/nomba", nombaPaymentRoutes);

app.use("/api/wallet", walletRoutes);
app.use("/api/referrals", referralRoutes);

app.use("/api/admin/wallet", adminWalletRoutes);
/*
|--------------------------------------------------------------------------
| ERROR HANDLING
|--------------------------------------------------------------------------
*/

app.use(
  notFoundMiddleware
);

app.use(
  errorMiddleware
);

export default app;
