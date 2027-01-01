import express from "express";

import protect from "../middleware/auth.middleware.js";
import distributorOnly from "../middleware/distributor.middleware.js";

import {
  distributorInitializeCheckout,
  distributorVerifyPayment,
  distributorGetMyOrders,
  distributorGetMyOrder,
} from "../controllers/distributorOrder.controller.js";

const router = express.Router();

router.use(protect, distributorOnly);

router.post("/checkout/initialize", distributorInitializeCheckout);
router.post("/checkout/verify", distributorVerifyPayment);

router.get("/", distributorGetMyOrders);
router.get("/:orderId", distributorGetMyOrder);

export default router;
