const axios = require("axios");

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:5000";

async function analyzeSentiment(text) {
  const res = await axios.post(
    `${ML_SERVICE_URL}/api/sentiment`,
    { text },
    { timeout: 5000 },
  );
  return res.data.sentiment;
}

async function predictBurnout(features) {
  const payload = {
    avg_sentiment_7d: features.avg_sentiment_7d,
    avg_sentiment_30d: features.avg_sentiment_30d,
    negative_days_in_one_month: features.negative_days_in_one_month,
    consecutive_days: features.consecutive_days,
    journal_count: features.journal_count,
    midnight_publish_ratio: features.midnight_publish_ratio,
  };

  const res = await axios.post(
    `${ML_SERVICE_URL}/api/logistic-regression/predict`,
    features,
    { timeout: 5000 },
  );
  const rawPercentage = res.data.percentage * 100; // konversi ke skala 0-100 di satu tempat saja
  return Number(rawPercentage.toFixed(2));
}

module.exports = { analyzeSentiment, predictBurnout };
