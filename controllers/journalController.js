const journalService = require("../services/journalServices");

exports.createJournal = async (req, res) => {
  try {
    const { title, journal_text } = req.body;
    if (!title || !journal_text) {
      return res
        .status(400)
        .json({ success: false, message: "Title and journal text are required" });
    }
    const result = await journalService.create(req.user._id, req.body);
    res.status(201).json({ success: true, message: "Journal created successfully", ...result });
  } catch (error) {
    console.error("Error creating journal:", error);
    if (error.response) {
      return res.status(502).json({ success: false, message: "ML service error", detail: error.response.data });
    }
    res.status(500).json({ success: false, message: "Failed to create journal", error: error.message });
  }
};

exports.getUserJournal = async (req, res) => {
  try {
    const data = await journalService.list(req.user._id, req.query);
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching journals:", error);
    res.status(500).json({ success: false, message: "Failed to fetch journals", error: error.message });
  }
};

exports.getJournalById = async (req, res) => {
  try {
    const journal = await journalService.getById(req.user._id, req.params.id);
    if (!journal) {
      return res.status(404).json({ success: false, message: "Journal not found" });
    }
    res.status(200).json({ journal });
  } catch (error) {
    console.error("Error fetching journal by ID:", error);
    res.status(500).json({ success: false, message: "Failed to fetch journal", error: error.message });
  }
};

exports.updateJournal = async (req, res) => {
  try {
    const { title, journal_text } = req.body;
    if (title !== undefined && (!title || title.trim() === '')) {
      return res.status(400).json({ success: false, message: "judul jurnal harus diisi" });
    }
    if (journal_text !== undefined && (!journal_text || journal_text.trim() === '')) {
      return res.status(400).json({ success: false, message: "deskripsi jurnal harus diisi" });
    }

    const journal = await journalService.update(req.user._id, req.params.id, req.body);
    if (!journal) {
      return res.status(404).json({ success: false, message: "Journal not found" });
    }
    res.status(200).json({ success: true, message: "Journal updated", journal });
  } catch (error) {
    console.error("Error updating journal:", error);
    if (error.response) {
      return res.status(502).json({ success: false, message: "ML service error", detail: error.response.data });
    }
    res.status(500).json({ success: false, message: "Failed to update journal", error: error.message });
  }
};

exports.deleteJournal = async (req, res) => {
  try {
    const journal = await journalService.remove(req.user._id, req.params.id);
    if (!journal) {
      return res.status(404).json({ success: false, message: "Journal not found" });
    }
    res.status(200).json({ success: true, message: "Journal deleted successfully" });
  } catch (error) {
    console.error("Error deleting journal:", error);
    res.status(500).json({ success: false, message: "Failed to delete journal", error: error.message });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const data = await journalService.getDashboardStats(req.user._id);
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({ success: false, message: "Failed to fetch dashboard stats", error: error.message });
  }
};

exports.getBurnoutTrend = async (req, res) => {
  try {
    const data = await journalService.getBurnoutTrend(req.user._id, Number(req.query.days) || 14);
    res.status(200).json({ data });
  } catch (error) {
    console.error("Error fetching burnout trend:", error);
    res.status(500).json({ success: false, message: "Failed to fetch burnout trend", error: error.message });
  }
};

exports.getCalendarHeatmap = async (req, res) => {
  try {
    const data = await journalService.getCalendarHeatmap(req.user._id);
    res.status(200).json({ data });
  } catch (error) {
    console.error("Error fetching calendar heatmap:", error);
    res.status(500).json({ success: false, message: "Failed to fetch calendar heatmap", error: error.message });
  }
};

exports.getRecommendationActivities = async (req, res) => {
  try {
    const recommendations = await journalService.getRecommendationActivities(req.user._id);
    res.status(200).json({ recommendations });
  } catch (error) {
    console.error("Error fetching recommendation activities:", error);
    res.status(500).json({ success: false, message: "Failed to fetch recommendation activities", error: error.message });
  }
};

exports.getAnalytics = async (req, res) => {
  try {
    const { granularity = "week", periods = 10 } = req.query;
    if (!["day", "week", "month"].includes(granularity)) {
      return res.status(400).json({ success: false, message: "Invalid granularity" });
    }
    const data = await journalService.getAnalytics(req.user._id, granularity, Number(periods));
    res.status(200).json({ granularity, data });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({ success: false, message: "Failed to fetch analytics", error: error.message });
  }
};

exports.getExportData = async (req, res) => {
  try {
    const { period = "week" } = req.query;
    const excelBuffer = await journalService.generateExportData(req.user._id, period);

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="analytics-report.xlsx"');
    res.status(200).send(excelBuffer);
  } catch (error) {
    console.error("Error generating export data:", error);
    res.status(500).json({ success: false, message: "Failed to generate export data", error: error.message });
  }
};
