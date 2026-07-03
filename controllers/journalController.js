const journalService = require("../services/journalServices");

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error.response) {
      return res
        .status(502)
        .json({ message: "ML service error", detail: error.response.data });
    }
    res.status(500).json({ message: error.message || "Server error" });
  }
};

exports.createJournal = handle(async (req, res) => {
  const { title, journal_text } = req.body;
  if (!title || !journal_text) {
    return res
      .status(400)
      .json({ message: "Title and journal text are required" });
  }
  const result = await journalService.create(req.user._id, req.body);
  res.status(201).json({ message: "Journal created successfully", ...result });
});

exports.getUserJournal = handle(async (req, res) => {
  res.status(200).json(await journalService.list(req.user._id, req.query));
});

exports.getJournalById = handle(async (req, res) => {
  const journal = await journalService.getById(req.user._id, req.params.id);
  if (!journal) return res.status(404).json({ message: "Journal not found" });
  res.status(200).json({ journal });
});

exports.updateJournal = handle(async (req, res) => {
  const journal = await journalService.update(
    req.user._id,
    req.params.id,
    req.body,
  );
  if (!journal) return res.status(404).json({ message: "Journal not found" });
  res.status(200).json({ message: "Journal updated", journal });
});

exports.deleteJournal = handle(async (req, res) => {
  const journal = await journalService.remove(req.user._id, req.params.id);
  if (!journal) return res.status(404).json({ message: "Journal not found" });
  res.status(200).json({ message: "Journal deleted" });
});

exports.getDashboardStats = handle(async (req, res) => {
  res.status(200).json(await journalService.getDashboardStats(req.user._id));
});

exports.getBurnoutTrend = handle(async (req, res) => {
  const data = await journalService.getBurnoutTrend(
    req.user._id,
    Number(req.query.days) || 14,
  );
  res.status(200).json({ data });
});

exports.getCalendarHeatmap = handle(async (req, res) => {
  const data = await journalService.getCalendarHeatmap(req.user._id);
  res.status(200).json({ data });
});

exports.getRecommendationActivities = handle(async (req, res) => {
  const recommendations = await journalService.getRecommendationActivities(
    req.user._id,
  );
  res.status(200).json({ recommendations });
});

exports.getAnalytics = handle(async (req, res) => {
  const { granularity = "week", periods = 10 } = req.query;
  if (!["day", "week", "month"].includes(granularity)) {
    return res.status(400).json({ message: "Invalid granularity" });
  }
  const data = await journalService.getAnalytics(
    req.user._id,
    granularity,
    Number(periods),
  );
  res.status(200).json({ granularity, data });
});

exports.getExportData = handle(async (req, res) => {
  const { period = "week" } = req.query;
  const excelBuffer = await journalService.generateExportData(req.user._id, period);

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", 'attachment; filename="analytics-report.xlsx"');
  res.status(200).send(excelBuffer);
});
