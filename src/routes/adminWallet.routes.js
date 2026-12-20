
import express from "express";

import protect from "../middleware/auth.middleware.js";
import authorize from "../middleware/role.middleware.js";

import {
  getAdminWithdrawals,
  adminMarkWithdrawalPaid,
  adminRejectWithdrawal,
  getAdminReferralOverview,
} from "../controllers/adminWallet.controller.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/withdrawals", getAdminWithdrawals);

router.patch(
  "/withdrawals/:id/pay",
  adminMarkWithdrawalPaid
);

router.patch(
  "/withdrawals/:id/reject",
  adminRejectWithdrawal
);

router.get("/referrals", getAdminReferralOverview);

export default router;
