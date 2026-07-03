const Journal = require("../models/Journal");
const exceljs = require("exceljs");
const { analyzeSentiment, predictBurnout } = require("../utils/mlClient");
const {
  getBurnoutLabel,
  toDateString,
  computeFeatures,
  getRecommendations,
  aggregateByGranularity,
} = require("../utils/journalAnalytics");

const roundBurnoutPercentage = (value) =>
  typeof value === "number" && Number.isFinite(value)
    ? Number(value.toFixed(2))
    : value;

const withLabel = (journal) => {
  const journalObject = journal.toObject();
  if (typeof journalObject.burnout_percentage === "number") {
    journalObject.burnout_percentage = roundBurnoutPercentage(
      journalObject.burnout_percentage,
    );
  }
  return {
    ...journalObject,
    burnout_label: getBurnoutLabel(journalObject.burnout_percentage),
  };
};

async function getJournalsSince(userId, days) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  return Journal.find({ userId, createdAt: { $gte: since } }).sort({
    createdAt: 1,
  });
}

async function create(userId, { title, journal_text }) {
  const sentimentScore = await analyzeSentiment(journal_text);

  const journals = await getJournalsSince(userId, 30);
  const allJournals = [
    ...journals,
    { sentiment: sentimentScore, createdAt: new Date() },
  ];

  const features = computeFeatures(allJournals);
  const burnoutPercentage = await predictBurnout(features);

  const newJournal = await Journal.create({
    userId,
    title,
    journal_text,
    sentiment: sentimentScore,
    burnout_percentage: burnoutPercentage,
  });

  return {
    journal: withLabel(newJournal),
    recommendations: getRecommendations(features, burnoutPercentage),
  };
}

async function list(userId, { label, search, page = 1, limit = 10 }) {
  const query = { userId };
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: "i" } },
      { journal_text: { $regex: search, $options: "i" } },
    ];
  }

  const all = await Journal.find(query).sort({ createdAt: -1 });
  let result = all.map(withLabel);
  if (label && label !== "All")
    result = result.filter((j) => j.burnout_label === label);

  const skip = (Number(page) - 1) * Number(limit);
  return {
    journals: result.slice(skip, skip + Number(limit)),
    pagination: {
      total: result.length,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(result.length / limit),
    },
  };
}

async function getById(userId, id) {
  const journal = await Journal.findOne({ _id: id, userId });
  return journal ? withLabel(journal) : null;
}

async function update(userId, id, { title, journal_text }) {
  return Journal.findOneAndUpdate(
    { _id: id, userId },
    { title, journal_text },
    { new: true },
  );
}

async function remove(userId, id) {
  return Journal.findOneAndDelete({ _id: id, userId });
}

async function getDashboardStats(userId) {
  const [totalJournal, journals] = await Promise.all([
    Journal.countDocuments({ userId }),
    getJournalsSince(userId, 30),
  ]);

  if (journals.length === 0) {
    return {
      total_journal: totalJournal,
      burnout_probability: null,
      burnout_change_this_week: null,
      current_streak: 0,
      avg_sentiment_30d: null,
      sentiment_trend: "stable",
      has_data_7d: false,
    };
  }

  const sorted = [...journals].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );
  const latest = sorted[0];
  const features = computeFeatures(journals);

  const uniqueDays = [
    ...new Set(journals.map((j) => toDateString(j.createdAt))),
  ]
    .sort()
    .reverse();
  let currentStreak = 0,
    checkDate = new Date();
  for (const day of uniqueDays) {
    if (day === toDateString(checkDate)) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else break;
  }

  const sevenAgo = new Date();
  sevenAgo.setDate(sevenAgo.getDate() - 7);
  const fourteenAgo = new Date();
  fourteenAgo.setDate(fourteenAgo.getDate() - 14);
  const avg = (arr) =>
    arr.length
      ? arr.reduce((s, j) => s + j.burnout_percentage, 0) / arr.length
      : null;
  const thisWeekAvg = avg(
    journals.filter((j) => new Date(j.createdAt) >= sevenAgo),
  );
  const lastWeekAvg = avg(
    journals.filter(
      (j) =>
        new Date(j.createdAt) >= fourteenAgo &&
        new Date(j.createdAt) < sevenAgo,
    ),
  );

  const ascSorted = [...journals].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  );
  const mid = Math.floor(ascSorted.length / 2);
  const sentAvg = (arr) =>
    arr.reduce((s, j) => s + j.sentiment, 0) / (arr.length || 1);
  const first = sentAvg(ascSorted.slice(0, mid));
  const second = sentAvg(ascSorted.slice(mid));
  const trend =
    second < first - 0.05
      ? "declining"
      : second > first + 0.05
        ? "improving"
        : "stable";

  return {
    total_journal: totalJournal,
    burnout_probability: roundBurnoutPercentage(latest.burnout_percentage),
    burnout_change_this_week:
      thisWeekAvg !== null && lastWeekAvg !== null
        ? thisWeekAvg - lastWeekAvg
        : null,
    current_streak: currentStreak,
    avg_sentiment_7d: features.avg_sentiment_7d,
    avg_sentiment_30d: features.avg_sentiment_30d,
    sentiment_trend: trend,
    has_data_7d: features.has_data_7d,
    has_data_30d: features.has_data_30d,
  };
}

async function getBurnoutTrend(userId, days = 14) {
  const journals = await getJournalsSince(userId, days);
  
  const groups = new Map();
  journals.forEach((j) => {
    const key = toDateString(j.createdAt);
    if (!groups.has(key)) groups.set(key, { sum: 0, count: 0 });
    const entry = groups.get(key);
    entry.sum += j.burnout_percentage;
    entry.count += 1;
  });

  const map = new Map();
  groups.forEach((value, key) => {
    map.set(key, value.sum / value.count);
  });

  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = toDateString(d);
    const value = map.get(key);
    result.push({
      date: key,
      burnout_percentage:
        value !== undefined && value !== null
          ? roundBurnoutPercentage(value)
          : null,
    });
  }
  return result;
}

async function getCalendarHeatmap(userId) {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  const journals = await Journal.find({
    userId,
    createdAt: { $gte: startOfWeek, $lt: endOfWeek },
  });
  const map = new Map(
    journals.map((j) => [
      toDateString(j.createdAt),
      getBurnoutLabel(j.burnout_percentage),
    ]),
  );

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    const key = toDateString(d);
    return { date: key, burnout_label: map.get(key) || null };
  });
}

async function getRecommendationActivities(userId) {
  const journals = await getJournalsSince(userId, 30);
  if (journals.length === 0) return [];
  const latestBurnout = journals[0].burnout_percentage || 0;
  return getRecommendations(computeFeatures(journals), latestBurnout);
}

async function getAnalytics(userId, granularity = "week", periods = 10) {
  const daysBack =
    granularity === "day"
      ? 14
      : granularity === "week"
        ? periods * 7
        : periods * 30;
  const journals = await getJournalsSince(userId, daysBack);
  return aggregateByGranularity(journals, granularity);
}

async function generateExportData(userId, period) {
  const daysBack = period === "month" ? 30 : 7;
  const journals = await getJournalsSince(userId, daysBack);
  
  const groups = new Map();
  journals.forEach(j => {
    const date = new Date(j.createdAt).toISOString().split("T")[0];
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(j);
  });
  
  const results = Array.from(groups.entries())
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([date, entries]) => {
      const avgSentiment = entries.reduce((sum, e) => sum + e.sentiment, 0) / entries.length;
      const avgBurnout = entries.reduce((sum, e) => sum + e.burnout_percentage, 0) / entries.length;
      return {
        date,
        sentiment: Number(avgSentiment.toFixed(2)),
        burnout: Number(avgBurnout.toFixed(2)),
        count: entries.length
      };
    });

  // Create Excel Workbook
  const workbook = new exceljs.Workbook();
  const worksheet = workbook.addWorksheet('Analytics Report');

  // Define Columns
  worksheet.columns = [
    { header: 'Tanggal', key: 'date', width: 20 },
    { header: 'Nilai Sentimen', key: 'sentiment', width: 20 },
    { header: 'Probabilitas Burnout (%)', key: 'burnout', width: 25 },
    { header: 'Jumlah Jurnal', key: 'count', width: 15 }
  ];

  // Style Header Row
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' }
  };

  // Add Rows
  worksheet.addRows(results);

  // Return buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}

module.exports = {
  create,
  list,
  getById,
  update,
  remove,
  getDashboardStats,
  getBurnoutTrend,
  getCalendarHeatmap,
  getRecommendationActivities,
  getAnalytics,
  getJournalsSince,
  generateExportData,
};
