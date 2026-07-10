const Journal = require("../models/Journal");
const AIPrediction = require("../models/AIPrediction");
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

// NEW: sentiment-based label, replaces burnout-based labels on journals.
// -1 to -0.25  -> "Bad"
// -0.24 to 0.24 -> "Neutral"
// 0.25 to 1     -> "Good"
function getSentimentLabel(sentiment) {
  if (typeof sentiment !== "number" || !Number.isFinite(sentiment)) {
    return null;
  }
  if (sentiment <= -0.25) return "Bad";
  if (sentiment <= 0.24) return "Neutral";
  return "Good";
}

// Helper: add `sentiment_label` to a journal object
function withSentimentLabel(journal) {
  const obj = journal.toObject ? journal.toObject() : { ...journal };
  obj.sentiment_label = getSentimentLabel(obj.sentiment);
  return obj;
}

// Helper: convert burnout percentage to label (used in responses)
function withBurnoutLabel(percentage) {
  if (percentage === null || percentage === undefined) return null;
  return getBurnoutLabel(roundBurnoutPercentage(percentage));
}

async function getJournalsSince(userId, days) {
  try {
    const since = new Date();
    since.setDate(since.getDate() - days);
    return Journal.find({ userId, createdAt: { $gte: since } }).sort({
      createdAt: 1,
    });
  } catch (error) {
    throw error;
  }
}

// NEW HELPER (CHANGED): recalculates burnout based on current journal state
// and writes a fresh AIPrediction snapshot. Called after ANY journal mutation
// (create, update, delete) since all three change the underlying feature set.
async function recalculateBurnoutPrediction(userId) {
  try {
    const journals = await getJournalsSince(userId, 30);
    const features = computeFeatures(journals);
    // If there are no journals in the window, the burnout probability
    // should be 0 (reset). Otherwise call the ML service.
    let burnoutPercentage = null;
    if (!journals || journals.length === 0) {
      burnoutPercentage = 0;
    } else {
      burnoutPercentage = await predictBurnout(features);
    }

    await AIPrediction.create({ userId, burnout_percentage: burnoutPercentage });

    return { burnoutPercentage, features };
  } catch (error) {
    throw error;
  }
}

async function create(userId, { title, journal_text }) {
  try {
    const sentimentScore = await analyzeSentiment(`${journal_text} ${title}`);

    const newJournal = await Journal.create({
      userId,
      title,
      journal_text,
      sentiment: sentimentScore,
    });

    const { burnoutPercentage, features } =
      await recalculateBurnoutPrediction(userId);

    return {
      // CHANGED: journal now carries sentiment_label instead of nothing
      journal: withSentimentLabel(newJournal),
      burnout: withBurnoutLabel(burnoutPercentage),
      recommendations: getRecommendations(features, burnoutPercentage),
    };
  } catch (error) {
    throw error;
  }
}

async function list(userId, { label, search, page = 1, limit = 10 }) {
  try {
    const query = { userId };
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { journal_text: { $regex: search, $options: "i" } },
      ];
    }

    const all = await Journal.find(query).sort({ createdAt: -1 });

    // Attach sentiment_label and burnout_label to each journal.
    // Burnout label is derived from the most recent AIPrediction at-or-before
    // the journal's createdAt; fall back to latest prediction if none exist.
    const predictions = await AIPrediction.find({ userId }).sort({
      createdAt: 1,
    });

    const result = all.map((j) => {
      const obj = withSentimentLabel(j);

      const jDate = new Date(j.createdAt);
      let matched = null;
      for (let i = predictions.length - 1; i >= 0; i--) {
        if (new Date(predictions[i].createdAt) <= jDate) {
          matched = predictions[i];
          break;
        }
      }
      if (!matched && predictions.length > 0)
        matched = predictions[predictions.length - 1];

      obj.burnout_label = matched
        ? getBurnoutLabel(matched.burnout_percentage)
        : null;

      return obj;
    });

    if (label && label !== "All") {
      // Accept both sentiment labels (Good/Neutral/Bad) and burnout labels
      const sentimentLabels = new Set(["Good", "Neutral", "Bad"]);
      if (sentimentLabels.has(label)) {
        const filtered = result.filter((j) => j.sentiment_label === label);
        result.length = 0;
        result.push(...filtered);
      } else {
        // frontend expects filter values like 'Burnout', 'At risk', 'Healthy'
        const filtered = result.filter((j) => j.burnout_label === label);
        result.length = 0;
        result.push(...filtered);
      }
    }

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
  } catch (error) {
    throw error;
  }
}

async function getById(userId, id) {
  try {
    const journal = await Journal.findOne({ _id: id, userId });
    // CHANGED: no burnout attached — just return the journal itself.
    return journal ? journal.toObject() : null;
  } catch (error) {
    throw error;
  }
}

async function update(userId, id, { title, journal_text }) {
  try {
    const sentimentScore = await analyzeSentiment(`${journal_text} ${title}`);

    const updatedJournal = await Journal.findOneAndUpdate(
      { _id: id, userId },
      { title, journal_text, sentiment: sentimentScore },
      { new: true },
    );

    // CHANGED: update() now recalculates burnout, since editing a journal
    // changes the feature set just as much as creating one does. Previously
    // this function didn't touch AIPrediction at all.
    if (updatedJournal) {
      await recalculateBurnoutPrediction(userId);
    }

    return updatedJournal;
  } catch (error) {
    throw error;
  }
}

async function remove(userId, id) {
  try {
    const deletedJournal = await Journal.findOneAndDelete({ _id: id, userId });

    // CHANGED: remove() now recalculates burnout too — deleting a journal
    // changes the aggregate feature set (e.g. avg_sentiment_30d), so the
    // "current" burnout score is stale until recomputed.
    if (deletedJournal) {
      await recalculateBurnoutPrediction(userId);
    }

    return deletedJournal;
  } catch (error) {
    throw error;
  }
}

async function getDashboardStats(userId) {
  try {
    const [totalJournal, journals] = await Promise.all([
      Journal.countDocuments({ userId }),
      getJournalsSince(userId, 30),
    ]);

    const prediction = await AIPrediction.findOne({ userId }).sort({
      createdAt: -1,
    });

    // CHANGED: guard against no prediction existing yet (new user).
    const burnout_probability = prediction ? prediction.burnout_percentage : null;

    if (journals.length === 0) {
      return {
        total_journal: totalJournal,
        burnout_probability: roundBurnoutPercentage(burnout_probability),
        burnout_change_this_week: null,
        current_streak: 0,
        avg_sentiment_30d: null,
        sentiment_trend: "stable",
        has_data_7d: false,
      };
    }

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

    // CHANGED: burnout_change_this_week now compares averages of AIPrediction
    // snapshots (grouped by the date each recalculation happened), not journal
    // dates — since predictions fire on every mutation, not per-journal.
    const sevenAgo = new Date();
    sevenAgo.setDate(sevenAgo.getDate() - 7);
    const fourteenAgo = new Date();
    fourteenAgo.setDate(fourteenAgo.getDate() - 14);

    const [thisWeekPredictions, lastWeekPredictions] = await Promise.all([
      AIPrediction.find({ userId, createdAt: { $gte: sevenAgo } }),
      AIPrediction.find({
        userId,
        createdAt: { $gte: fourteenAgo, $lt: sevenAgo },
      }),
    ]);
    const avg = (arr) =>
      arr.length
        ? arr.reduce((s, p) => s + p.burnout_percentage, 0) / arr.length
        : null;
    const thisWeekAvg = avg(thisWeekPredictions);
    const lastWeekAvg = avg(lastWeekPredictions);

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
      burnout_probability: roundBurnoutPercentage(burnout_probability),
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
  } catch (error) {
    throw error;
  }
}

async function getBurnoutTrend(userId, days = 14) {
  try {
    // CHANGED: entirely sourced from AIPrediction's own createdAt timeline now —
    // this represents "how the score changed over time" (each mutation event),
    // not "burnout per journal entry".
    const since = new Date();
    since.setDate(since.getDate() - days);
    const predictions = await AIPrediction.find({
      userId,
      createdAt: { $gte: since },
    }).sort({ createdAt: 1 });

    // Use the latest prediction in each day (most recent createdAt),
    // not the average of that day's snapshots.
    const latestPerDay = new Map();
    predictions.forEach((p) => {
      const key = toDateString(p.createdAt);
      const existing = latestPerDay.get(key);
      if (!existing || new Date(p.createdAt) > new Date(existing.createdAt)) {
        latestPerDay.set(key, p);
      }
    });

    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toDateString(d);
      const p = latestPerDay.get(key);
      const value = p ? p.burnout_percentage : null;
      result.push({
        date: key,
        burnout_percentage: value !== null ? roundBurnoutPercentage(value) : null,
      });
    }
    return result;
  } catch (error) {
    throw error;
  }
}

async function getCalendarHeatmap(userId) {
  try {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    // CHANGED: heatmap now reflects "did the burnout score change on this day"
    // (i.e. was there any journal mutation), not "burnout of journals written
    // that day" — those are different questions now.
    const predictions = await AIPrediction.find({
      userId,
      createdAt: { $gte: startOfWeek, $lt: endOfWeek },
    });
    const map = new Map(
      predictions.map((p) => [
        toDateString(p.createdAt),
        getBurnoutLabel(p.burnout_percentage),
      ]),
    );

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const key = toDateString(d);
      return { date: key, burnout_label: map.get(key) || null };
    });
  } catch (error) {
    throw error;
  }
}

async function getRecommendationActivities(userId) {
  try {
    const journals = await getJournalsSince(userId, 30);
    if (journals.length === 0) return [];

    // CHANGED: latestBurnout is the single latest AIPrediction for this user —
    // there is no "journals[0].burnout_percentage" anymore.
    const latestPrediction = await AIPrediction.findOne({ userId }).sort({
      createdAt: -1,
    });
    const latestBurnout = latestPrediction
      ? latestPrediction.burnout_percentage
      : 0;

    return getRecommendations(computeFeatures(journals), latestBurnout);
  } catch (error) {
    throw error;
  }
}

async function getAnalytics(userId, granularity = "week", periods = 10) {
  try {
    const daysBack =
      granularity === "day"
        ? 14
        : granularity === "week"
          ? periods * 7
          : periods * 30;
    const journals = await getJournalsSince(userId, daysBack);
    return aggregateByGranularity(journals, granularity);
    // NOT CHANGED — flagged below (bug warning #2), since I can't see whether
    // aggregateByGranularity reads burnout_percentage off journal objects.
  } catch (error) {
    throw error;
  }
}

async function generateExportData(userId, period) {
  try {
    const daysBack = period === "month" ? 30 : 7;

    // CHANGED: export now reports "journal count + sentiment" (still per-journal,
    // still valid) alongside "burnout snapshots" (per-prediction-event, no longer
    // per-journal) as two separate date-grouped series, joined by date.
    const journals = await getJournalsSince(userId, daysBack);

    const since = new Date();
    since.setDate(since.getDate() - daysBack);
    const predictions = await AIPrediction.find({
      userId,
      createdAt: { $gte: since },
    });

    const journalGroups = new Map();
    journals.forEach((j) => {
      const date = new Date(j.createdAt).toISOString().split("T")[0];
      if (!journalGroups.has(date)) journalGroups.set(date, []);
      journalGroups.get(date).push(j);
    });

    const predictionGroups = new Map();
    predictions.forEach((p) => {
      const date = new Date(p.createdAt).toISOString().split("T")[0];
      if (!predictionGroups.has(date)) predictionGroups.set(date, []);
      predictionGroups.get(date).push(p);
    });

    const allDates = new Set([
      ...journalGroups.keys(),
      ...predictionGroups.keys(),
    ]);

    const results = Array.from(allDates)
      .sort((a, b) => (a > b ? 1 : -1))
      .map((date) => {
        const entries = journalGroups.get(date) || [];
        const dayPredictions = predictionGroups.get(date) || [];

        const avgSentiment = entries.length
          ? entries.reduce((sum, e) => sum + e.sentiment, 0) / entries.length
          : null;
        // Use the latest prediction for the day (most recent createdAt)
        const latestPred = dayPredictions.length
          ? dayPredictions.reduce((a, b) =>
            new Date(a.createdAt) > new Date(b.createdAt) ? a : b,
          )
          : null;
        const avgBurnout = latestPred ? latestPred.burnout_percentage : null;

        return {
          date,
          sentiment:
            avgSentiment !== null ? Number(avgSentiment.toFixed(2)) : null,
          burnout: avgBurnout !== null ? Number(avgBurnout.toFixed(2)) : null,
          count: entries.length,
        };
      });

    const workbook = new exceljs.Workbook();
    const worksheet = workbook.addWorksheet("Analytics Report");

    worksheet.columns = [
      { header: "Tanggal", key: "date", width: 20 },
      { header: "Nilai Sentimen", key: "sentiment", width: 20 },
      { header: "Probabilitas Burnout (%)", key: "burnout", width: 25 },
      { header: "Jumlah Jurnal", key: "count", width: 15 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    worksheet.addRows(results);

    const buffer = await workbook.xlsx.writeBuffer();
    return buffer;
  } catch (error) {
    throw error;
  }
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
  getSentimentLabel,
};
