
import express from "express";

import protect from "../middleware/auth.middleware.js";

import {
  getMyReferralStats,
  getMyReferralHistory,
} from "../controllers/referral.controller.js";

const router = express.Router();

// All referral routes require authentication.
router.use(protect);

// Get referral ID and referral statistics.
router.get("/", getMyReferralStats);

// Get referral order history.
router.get("/history", getMyReferralHistory);

export default router;
