const sedangActivities = [
  {
    id: "gratitude",
    slug: "gratitude",
    title: "Gratitude Journal",
    description: "Write down 3 small things that went right.",
    short_description: "Shifts focus away from stressors.",
    duration: "5 mins",
    icon: "star-four-points",
    route: "/gratitude",
    color: "#13734B",
    steps: [
      "Think of 3 small things that went well today, no matter how small (e.g., nice weather, good food, or a smile from someone).",
      "Write down each thing in detail so you can easily recall the positive feelings.",
      "Take a moment to reflect on how these things make you feel calmer and better.",
      "Make this a habit to train your mind to easily find positivity even under pressure."
    ]
  },
  {
    id: "meditation",
    slug: "meditation",
    title: "Guided Meditation",
    description: "A gentle sit with a short reflection after.",
    short_description: "Reduces mental fatigue and emotional overload.",
    duration: "10 mins",
    icon: "flower-outline",
    route: "/meditation",
    color: "#13734B",
    steps: [
      "Find a comfortable seated position in a quiet place, then gently close your eyes.",
      "Inhale deeply through your nose, and exhale slowly through your mouth. Feel the tension in your body release with every exhale.",
      "Focus all your attention on the natural rhythm of your breath going in and out.",
      "If your mind starts wandering to problems or other things, don't judge it. Acknowledge it, and gently bring your focus back to your breath.",
      "Do this consistently for 10 minutes, and slowly open your eyes when you feel ready."
    ]
  }
];

const tinggiActivities = [
  {
    id: "breathing",
    slug: "breathing",
    title: "Mindful Breathing",
    description: "Slow your body down with box breathing.",
    short_description: "Calms the nervous system when stress spikes.",
    duration: "3–5 mins",
    icon: "air-filter",
    route: "/breathing",
    color: "#13734B",
    steps: [
      "Sit upright but relaxed. Exhale completely from your lungs.",
      "Inhale slowly and deeply through your nose, counting silently for 4 seconds.",
      "Hold your breath for 4 seconds.",
      "Exhale slowly through your mouth for 4 seconds.",
      "Hold your breath again (with empty lungs) for 4 seconds.",
      "Repeat this cycle continuously for 3 to 5 minutes until your heart rate slows down and your mind is calmer."
    ]
  },
  {
    id: "grounding",
    slug: "grounding",
    title: "Grounding 5-4-3-2-1",
    description: "Anchor yourself back into the present moment.",
    short_description: "Interrupts anxious spirals and burnout numbness.",
    duration: "4 mins",
    icon: "anchor",
    route: "/grounding",
    color: "#13734B",
    steps: [
      "Name 5 things around you that you can SEE right now (e.g., a chair, clock, glass, book).",
      "Name 4 things you can TOUCH or feel the texture of (e.g., the fabric of your clothes, the table surface, the breeze).",
      "Name 3 different sounds you can HEAR (e.g., the sound of a fan, vehicles outside, or footsteps).",
      "Name 2 scents you can SMELL (e.g., the aroma of coffee, perfume, or air freshener).",
      "Name 1 thing you can TASTE on your tongue (if there's nothing, you can take a small sip of water)."
    ]
  }
];

const RECOMMENDATION_DATA = {
  tier_1: {
    level: "Low Burnout / Healthy",
    range: [0, 35],
    focus: "Maintenance & Prevention",
    description: "Your mental state is stable. Do light activities to keep your mood and mind positive.",
    activities: [], // Bisa disesuaikan jika ingin ada aktivitas untuk tier 1
  },
  tier_2: {
    level: "Moderate Burnout",
    range: [36, 70],
    focus: "Active Calming & Grounding",
    description: "You are starting to feel exhausted and anxious. You need to distract your mind through structured physical guidance.",
    activities: sedangActivities,
  },
  tier_3: {
    level: "High Burnout",
    range: [71, 100],
    focus: "Release & Minimal Sensory Relaxation",
    description: "You are experiencing extreme mental fatigue. Focus on minimalist audio and visual stimulation.",
    activities: tinggiActivities,
  },
};

module.exports = {
  RECOMMENDATION_DATA,
};
