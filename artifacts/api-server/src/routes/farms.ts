import { Router } from "express";
import { db } from "@workspace/db";
import { farmsTable } from "@workspace/db";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const farms = await db.select().from(farmsTable);
    const totalInvestment = farms.reduce((sum, f) => sum + parseFloat(f.investmentAmount as string), 0);
    const totalProjectedRevenue = farms.reduce((sum, f) => sum + parseFloat(f.projectedRevenue as string), 0);
    res.json({
      farms: farms.map(f => ({
        id: f.id,
        name: f.name,
        location: f.location,
        crop: f.crop,
        projectedRevenue: parseFloat(f.projectedRevenue as string),
        investmentAmount: parseFloat(f.investmentAmount as string),
        status: f.status,
        startDate: f.startDate,
        endDate: f.endDate,
      })),
      totalInvestment,
      totalProjectedRevenue,
    });
  } catch (err) {
    req.log.error({ err }, "Get farms failed");
    res.status(500).json({ error: "Failed to get farms" });
  }
});

export default router;
