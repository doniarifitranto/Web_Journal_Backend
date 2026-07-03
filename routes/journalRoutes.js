const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  createJournal,
  getUserJournal,
  getJournalById,
  updateJournal,
  deleteJournal,
  getDashboardStats,
  getBurnoutTrend,
  getCalendarHeatmap,
  getRecommendationActivities,
  getAnalytics,
  getExportData,
} = require("../controllers/journalController");

router.post("/", protect, createJournal);
router.get("/", protect, getUserJournal);
router.get("/dashboard/stats", protect, getDashboardStats);
router.get("/dashboard/trend", protect, getBurnoutTrend);
router.get("/dashboard/calendar", protect, getCalendarHeatmap);
router.get("/dashboard/recommendations", protect, getRecommendationActivities);
router.get("/analytics/data", protect, getAnalytics);
router.get("/export", protect, getExportData);
router.get("/:id", protect, getJournalById);
router.put("/:id", protect, updateJournal);
router.delete("/:id", protect, deleteJournal);

module.exports = router;
