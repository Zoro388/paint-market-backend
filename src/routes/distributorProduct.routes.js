import express from "express";

import protect from "../middleware/auth.middleware.js";
import authorize from "../middleware/role.middleware.js";
import upload from "../middleware/upload.middleware.js";

import {
  adminGetDistributorProducts,
  adminCreateDistributorProduct,
  adminUpdateDistributorProduct,
  adminUpdateDistributorProductStatus,
  adminDeleteDistributorProduct,
} from "../controllers/distributorProduct.controller.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/", adminGetDistributorProducts);

router.post(
  "/",
  upload.any(),
  adminCreateDistributorProduct
);

router.put(
  "/:id",
  upload.any(),
  adminUpdateDistributorProduct
);

router.patch(
  "/:id/status",
  adminUpdateDistributorProductStatus
);

router.delete(
  "/:id",
  adminDeleteDistributorProduct
);

export default router;
