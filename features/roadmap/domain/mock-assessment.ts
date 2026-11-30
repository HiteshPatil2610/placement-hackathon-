/**
 * Mock drive scoring (roadmap 3.4).
 *
 * A question set is versioned and immutable once used; an attempt draws a
 * reproducible subset (seeded shuffle) and is scored against that version's
 * answer key. The report breaks the score down by round and topic, names the
 * weak topics (below the threshold), and explains each item. A mock score
 * never feeds a real drive's eligibility.
 *
 * Pure.
 */

export interface MockQuestion {
  id: string;
  round: "Aptitude" | "Technical" | "Coding concepts";
  topic: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface QuestionSetVersion {
  id: string;
  version: number;
  questions: MockQuestion[];
}

export interface TopicScore {
  round: string;
  topic: string;
  correct: number;
  total: number;
  percent: number;
}

export interface AttemptReport {
  questionSetVersion: string;
  correct: number;
  total: number;
  percent: number;
  byRound: { round: string; correct: number; total: number; percent: number }[];
  byTopic: TopicScore[];
  weakTopics: string[];
  items: { question: MockQuestion; chosen: number | null; correct: boolean }[];
}

/** Mulberry32: a small seeded generator, so a seed always draws the same subset. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` questions from the set, in a seed-determined order. */
export function drawQuestions(set: QuestionSetVersion, count: number, seed: number): MockQuestion[] {
  const random = seeded(seed);
  const pool = [...set.questions];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

const pct = (correct: number, total: number) => (total === 0 ? 0 : Math.round((correct / total) * 100));

export function scoreAttempt(
  set: QuestionSetVersion,
  drawn: MockQuestion[],
  answers: Record<string, number | null>,
  weakBelowPercent = 60
): AttemptReport {
  const items = drawn.map((question) => {
    const chosen = answers[question.id] ?? null;
    return { question, chosen, correct: chosen === question.answerIndex };
  });

  const group = <K extends string>(keyOf: (q: MockQuestion) => K) => {
    const groups = new Map<K, { correct: number; total: number; sample: MockQuestion }>();
    for (const item of items) {
      const k = keyOf(item.question);
      const g = groups.get(k) ?? { correct: 0, total: 0, sample: item.question };
      g.total++;
      if (item.correct) g.correct++;
      groups.set(k, g);
    }
    return [...groups.entries()];
  };

  const byRound = group((q) => q.round).map(([round, g]) => ({ round, correct: g.correct, total: g.total, percent: pct(g.correct, g.total) }));
  const byTopic = group((q) => q.topic).map(([topic, g]) => ({
    round: g.sample.round, topic, correct: g.correct, total: g.total, percent: pct(g.correct, g.total),
  }));
  const correct = items.filter((item) => item.correct).length;

  return {
    questionSetVersion: `${set.id} v${set.version}`,
    correct,
    total: items.length,
    percent: pct(correct, items.length),
    byRound,
    byTopic,
    weakTopics: byTopic.filter((topic) => topic.percent < weakBelowPercent).sort((a, b) => a.percent - b.percent).map((topic) => topic.topic),
    items,
  };
}
