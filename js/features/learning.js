// Learning progress (FR-02). Progress belongs to the person, not to a trip:
// journeyId is the constant 'umum' so creating/switching journeys never hides progress.
import { getDB, withTx, nowISO } from '../core/db.js';

export const LEARNER = 'umum';

export async function getProgress(lessonId) {
  const db = await getDB();
  return (await withTx(db, 'learningProgress', 'readonly', (s) => s.learningProgress.get([LEARNER, lessonId]))) || null;
}

export async function listProgress() {
  const db = await getDB();
  return withTx(db, 'learningProgress', 'readonly', (s) => s.learningProgress.getAllByIndex('journeyId', LEARNER));
}

async function update(lessonId, patch) {
  const db = await getDB();
  return withTx(db, 'learningProgress', 'readwrite', async (s) => {
    const cur = (await s.learningProgress.get([LEARNER, lessonId])) || { journeyId: LEARNER, lessonId, status: 'in_progress', lastSection: 0, quizResult: null };
    const next = { ...cur, ...patch(cur), updatedAt: nowISO() };
    await s.learningProgress.put(next);
    return next;
  });
}

export const touchLesson = (lessonId, lastSection = 0) =>
  update(lessonId, (c) => ({ lastSection: Math.max(0, lastSection | 0), status: c.status === 'completed' ? 'completed' : 'in_progress' }));

export const setCompleted = (lessonId, done) =>
  update(lessonId, () => ({ status: done ? 'completed' : 'in_progress', completedAt: done ? nowISO() : null }));

export const saveQuizResult = (lessonId, result) => update(lessonId, () => ({ quizResult: result }));

/** Grade answers {qid: optionIndex}. Pure. Measures understanding only. */
export function gradeQuiz(quiz, answers) {
  const items = quiz.map((q) => {
    const idx = answers[q.id];
    const chosen = Number.isInteger(idx) ? q.options[idx] : null;
    return { id: q.id, answered: !!chosen, correct: !!chosen?.correct, explanation: chosen?.explanation ?? null };
  });
  return { total: quiz.length, answered: items.filter((i) => i.answered).length, correct: items.filter((i) => i.correct).length, items };
}

/** Summary for a module: completed/total. Pure. */
export function moduleProgress(lessonIds, progressList) {
  const byId = new Map(progressList.map((p) => [p.lessonId, p]));
  const completed = lessonIds.filter((id) => byId.get(id)?.status === 'completed').length;
  const started = lessonIds.filter((id) => byId.has(id)).length;
  return { total: lessonIds.length, completed, started, state: lessonIds.length && completed === lessonIds.length ? 'completed' : started ? 'in_progress' : 'not_started' };
}
