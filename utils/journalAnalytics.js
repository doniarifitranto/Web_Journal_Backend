function getBurnoutLabel(percentage) {
  if (percentage >= 70) return "Burnout";
  if (percentage >= 40) return "At risk";
  return "Healthy";
}

function toDateString(date) {
  return new Date(date).toISOString().split("T")[0];
}

// Signed streak (-30 s/d 30), sesuai seeder.py: positif = good streak, negatif = bad streak
function calculateConsecutiveDays(allJournals) {
  const dailySentimentMap = new Map();

  allJournals.forEach((journal) => {
    const dateString = toDateString(journal.createdAt);
    if (!dailySentimentMap.has(dateString)) {
      dailySentimentMap.set(dateString, { sum: 0, count: 0 });
    }
    const entry = dailySentimentMap.get(dateString);
    entry.sum += journal.sentiment;
    entry.count += 1;
  });

  const dailyStatusMap = new Map();
  dailySentimentMap.forEach((value, dateString) => {
    dailyStatusMap.set(dateString, value.sum / value.count >= 0); // netral = 0 (skala -1 s/d 1)
  });

  let checkDate = new Date();
  let streakDirection = null;
  let streakCount = 0;

  for (let i = 0; i < 30; i++) {
    const dateString = toDateString(checkDate);

    if (dailyStatusMap.has(dateString)) {
      const isGoodDay = dailyStatusMap.get(dateString);
      if (streakDirection === null) {
        streakDirection = isGoodDay;
        streakCount = 1;
      } else if (isGoodDay === streakDirection) {
        streakCount++;
      } else {
        break;
      }
    } else if (streakDirection !== null) {
      break;
    }

    checkDate.setDate(checkDate.getDate() - 1);
  }

  const consecutive_days =
    streakDirection === false ? -streakCount : streakCount;
  return Math.max(-30, Math.min(30, consecutive_days));
}

// Hitung 6 fitur untuk dikirim ke endpoint predict (nama field harus persis match README/index.py)
function computeFeatures(allJournals) {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  let sum30d = 0;
  let sum7d = 0;
  let count7d = 0;
  let midnightCount = 0;
  const dailySentimentMap = new Map();

  allJournals.forEach((journal) => {
    const journalDate = new Date(journal.createdAt);
    const dateString = toDateString(journalDate);
    const hour = journalDate.getHours();

    sum30d += journal.sentiment;

    if (journalDate >= sevenDaysAgo) {
      sum7d += journal.sentiment;
      count7d++;
    }

    if (!dailySentimentMap.has(dateString)) {
      dailySentimentMap.set(dateString, { sum: 0, count: 0 });
    }
    const daily = dailySentimentMap.get(dateString);
    daily.sum += journal.sentiment;
    daily.count += 1;

    if (hour >= 0 && hour < 5) {
      midnightCount++;
    }
  });

  const journal_count = allJournals.length;
  const negative_days_in_one_month = [...dailySentimentMap.values()].filter(
    (daily) => daily.sum / daily.count < 0,
  ).length;

  return {
    avg_sentiment_7d: count7d > 0 ? sum7d / count7d : 0,
    avg_sentiment_30d: journal_count > 0 ? sum30d / journal_count : 0,
    negative_days_in_one_month,
    consecutive_days: calculateConsecutiveDays(allJournals),
    journal_count,
    midnight_publish_ratio:
      journal_count > 0 ? midnightCount / journal_count : 0,
    has_data_7d: count7d > 0,
    has_data_30d: journal_count > 0,
    entry_count_7d: count7d,
  };
}

function getRecommendations(features) {
  const recs = [];

  if (features.midnight_publish_ratio > 0.3) {
    recs.push({
      title: "Evening Reflection",
      duration: "3 mins",
      reason: "Sering menulis larut malam",
    });
  }
  if (features.avg_sentiment_7d < -0.2) {
    recs.push({
      title: "Mindful Breathing",
      duration: "5 mins",
      reason: "Mood minggu ini cenderung rendah",
    });
  }
  if (features.consecutive_days <= -3) {
    recs.push({
      title: "Guided Meditation",
      duration: "10 mins",
      reason: "Beberapa hari berturut-turut mood kurang baik",
    });
  }
  if (recs.length === 0) {
    recs.push({
      title: "Guided Meditation",
      duration: "10 mins",
      reason: "Rekomendasi umum",
    });
  }

  return recs;
}

function getISOWeekKey(date) {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function aggregateByGranularity(journals, granularity) {
  const groups = new Map();

  journals.forEach((j) => {
    const date = new Date(j.createdAt);
    let key;
    if (granularity === "day") key = toDateString(date);
    else if (granularity === "week") key = getISOWeekKey(date);
    else key = date.toISOString().slice(0, 7);

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(j);
  });

  return Array.from(groups.entries())
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([period, entries]) => ({
      period,
      avg_sentiment:
        entries.reduce((sum, e) => sum + e.sentiment, 0) / entries.length,
      entry_count: entries.length,
    }));
}

module.exports = {
  getBurnoutLabel,
  toDateString,
  computeFeatures,
  getRecommendations,
  aggregateByGranularity,
};
