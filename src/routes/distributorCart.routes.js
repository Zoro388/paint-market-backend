import express from "express";

import protect from "../middleware/auth.middleware.js";
import distributorOnly from "../middleware/distributor.middleware.js";

import {
  distributorGetCart,
  distributorAddToCart,
  distributorUpdateCartItem,
  distributorRemoveCartItem,
  distributorClearCart,
} from "../controllers/distributorCart.controller.js";

const router = express.Router();

router.use(protect, distributorOnly);

router.get("/", distributorGetCart);
router.post("/items", distributorAddToCart);
router.patch("/items/:productId", distributorUpdateCartItem);
router.delete("/items/:productId", distributorRemoveCartItem);
router.delete("/", distributorClearCart);

export default router;
