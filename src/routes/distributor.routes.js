import express from "express";

import protect from "../middleware/auth.middleware.js";
import authorize from "../middleware/role.middleware.js";

import {
  getDistributors,
  createDistributor,
  updateDistributor,
  updateDistributorStatus,
  resetDistributorPassword,
} from "../controllers/distributor.controller.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/", getDistributors);

router.post("/", createDistributor);

router.put("/:id", updateDistributor);

router.patch("/:id/status", updateDistributorStatus);

router.post("/:id/reset-password", resetDistributorPassword);

export default router;