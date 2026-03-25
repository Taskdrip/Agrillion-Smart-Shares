import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import walletRouter from "./wallet.js";
import vtuRouter from "./vtu.js";
import sharesRouter from "./shares.js";
import billsRouter from "./bills.js";
import referralRouter from "./referral.js";
import farmsRouter from "./farms.js";
import spinRouter from "./spin.js";
import leaderboardRouter from "./leaderboard.js";
import liquidityRouter from "./liquidity.js";
import paymentsRouter from "./payments.js";
import adminRouter from "./admin.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/user", authRouter);
router.use("/wallet", walletRouter);
router.use("/vtu", vtuRouter);
router.use("/shares", sharesRouter);
router.use("/mining", sharesRouter);
router.use("/bills", billsRouter);
router.use("/referral", referralRouter);
router.use("/farms", farmsRouter);
router.use("/spin", spinRouter);
router.use("/leaderboard", leaderboardRouter);
router.use("/liquidity", liquidityRouter);
router.use("/payments", paymentsRouter);
router.use("/admin", adminRouter);

export default router;
