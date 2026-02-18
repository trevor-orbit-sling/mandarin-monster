insert into public.hsk_terms (hsk_level, trad, simp, pinyin, meaning_en, term_type)
values
  (1, '你好', '你好', 'ni hao', 'hello', 'word'),
  (1, '謝謝', '谢谢', 'xie xie', 'thank you', 'word'),
  (1, '我', '我', 'wo', 'I; me', 'character'),
  (2, '學校', '学校', 'xue xiao', 'school', 'word'),
  (2, '昨天', '昨天', 'zuo tian', 'yesterday', 'word'),
  (3, '準備', '准备', 'zhun bei', 'to prepare', 'word'),
  (4, '參加', '参加', 'can jia', 'to participate', 'word'),
  (5, '環境', '环境', 'huan jing', 'environment', 'word'),
  (6, '效率', '效率', 'xiao lu', 'efficiency', 'word')
on conflict do nothing;

insert into public.conversation_templates (name, situation, target_functions, difficulty_band)
values
  ('Coffee Order', 'Ordering coffee at a busy cafe in Taipei', '["ordering", "politeness", "quantities"]', 'hsk1-2'),
  ('Job Interview Intro', 'Short self-introduction for a Mandarin interview', '["self-intro", "work background"]', 'hsk3-4'),
  ('Travel Check-in', 'Hotel check-in while asking for late checkout', '["travel", "requests", "time"]', 'hsk2-3'),
  ('Doctor Visit', 'Explaining symptoms to a clinic receptionist', '["health", "description", "urgency"]', 'hsk4-5')
on conflict do nothing;

insert into public.quests (code, name, rule_json, xp_reward)
values
  ('reviews_10_morning', 'Do 10 reviews before noon', '{"type":"reviews_before_hour","count":10,"hour":12}', 20),
  ('priority_words_3', 'Use 3 priority words in conversation', '{"type":"priority_words_in_dialogue","count":3}', 25),
  ('conversation_3_turns', 'Complete one 3-turn conversation', '{"type":"conversation_turns","count":3}', 20),
  ('no_again_15', 'Review 15 cards with no Again', '{"type":"review_streak_non_again","count":15}', 30)
on conflict (code) do nothing;

insert into public.badges (code, name, rule_json)
values
  ('first_import', 'First Import', '{"type":"imports","count":1}'),
  ('streak_7', '7-Day Streak', '{"type":"streak_days","count":7}'),
  ('reviews_100', '100 Reviews', '{"type":"reviews_total","count":100}'),
  ('dialogues_25', '25 Dialogues', '{"type":"dialogues_total","count":25}')
on conflict (code) do nothing;
