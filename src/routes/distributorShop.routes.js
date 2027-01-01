import express from "express";

import protect from "../middleware/auth.middleware.js";
import distributorOnly from "../middleware/distributor.middleware.js";

import {
  distributorGetShopProducts,
  distributorGetShopProduct,
} from "../controllers/distributorShop.controller.js";

const router = express.Router();

router.use(protect, distributorOnly);

router.get("/products", distributorGetShopProducts);
router.get("/products/:id", distributorGetShopProduct);

export default router;
