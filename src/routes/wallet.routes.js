
import express from "express";
import protect from "../middleware/auth.middleware.js";

import {
  getMyWallet,
  getMyWalletTransactions,
  requestWalletWithdrawal,
  getMyWithdrawals,
} from "../controllers/wallet.controller.js";

const router = express.Router();

router.use(protect);

router.get("/", getMyWallet);
router.get("/transactions", getMyWalletTransactions);

router.post("/withdrawals", requestWalletWithdrawal);
router.get("/withdrawals", getMyWithdrawals);

export default router;
