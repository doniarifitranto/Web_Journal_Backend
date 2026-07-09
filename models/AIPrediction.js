const mongoose = require("mongoose");

const AIPredictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    burnout_percentage: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

AIPredictionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("AIPrediction", AIPredictionSchema);
