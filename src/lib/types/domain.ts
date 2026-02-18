export type CardGrade = "again" | "good" | "easy";
export type ScriptMode = "traditional" | "simplified";
export type StudyMode = "review" | "priority" | "new";
export type ProviderKind = "tts" | "stt" | "image" | "dialogue";

export type CardStatus = "new" | "learning" | "review" | "suspended";

export interface UserCard {
  id: string;
  user_id: string;
  hsk_term_id: string | null;
  front_trad: string;
  front_simp: string | null;
  pinyin: string | null;
  meaning_en: string;
  status: CardStatus;
  created_at: string;
  updated_at: string;
}

export interface FsrsStateRow {
  card_id: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  due_at: string;
  last_review: string | null;
  updated_at: string;
}

export interface StudyQueueCard extends UserCard {
  studyMode: StudyMode;
  dueAt: string | null;
  isPriority: boolean;
}

export interface HskTerm {
  id: string;
  hsk_level: number;
  trad: string;
  simp: string;
  pinyin: string | null;
  meaning_en: string;
  term_type: "word" | "character";
}

export interface ConversationFeedback {
  intentMatch: boolean;
  correctedPhrase: string;
  explanationEn: string;
}

export interface QuestStatus {
  questId: string;
  code: string;
  name: string;
  progress: number;
  target: number;
  completed: boolean;
  xpReward: number;
}
