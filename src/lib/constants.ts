export const STUDY_SESSION_DEFAULT_SIZE = 30;

export const STUDY_QUEUE_RATIOS = {
  review: 0.7,
  priority: 0.2,
  new: 0.1,
} as const;

export const PRIORITY_BOOST_DAYS = 7;
export const DAILY_REVIEW_GOAL = 20;

export const XP = {
  review: {
    again: 2,
    good: 8,
    easy: 10,
  },
  conversationTurn: 5,
  dailyCompletionBonus: 30,
} as const;

export const MEDIA_SOURCE = {
  userUpload: "user_upload",
  aiGenerated: "ai_generated",
} as const;

export const DEFAULT_SCRIPT_MODE = "traditional";
export const DEFAULT_DAILY_GOAL_REVIEWS = 20;
