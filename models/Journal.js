const mongoose = require("mongoose");

const journalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
    },
    journal_text: {
      type: String,
      required: [true, "Journal text is required"],
    },
    sentiment: {
      type: Number,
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

journalSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Journal", journalSchema);
