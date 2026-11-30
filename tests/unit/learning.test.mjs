import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeQuiz, moduleProgress } from '../../js/features/learning.js';

const quiz = [
  { id: 'q1', options: [{ correct: false, explanation: 'a' }, { correct: true, explanation: 'b' }] },
  { id: 'q2', options: [{ correct: true, explanation: 'c' }, { correct: false, explanation: 'd' }] },
];

test('gradeQuiz returns per-question explanations', () => {
  const g = gradeQuiz(quiz, { q1: 0 });
  assert.equal(g.correct, 0);
  assert.equal(g.answered, 1);
  assert.equal(g.items[0].explanation, 'a');
  assert.equal(g.items[1].answered, false);
  assert.equal(gradeQuiz(quiz, { q1: 1, q2: 0 }).correct, 2);
  assert.equal(gradeQuiz(quiz, { q1: 9 }).answered, 0);
});

test('moduleProgress', () => {
  assert.equal(moduleProgress([], []).state, 'not_started');
  const p = [{ lessonId: 'a', status: 'completed' }, { lessonId: 'b', status: 'in_progress' }];
  assert.deepEqual(moduleProgress(['a', 'b'], p), { total: 2, completed: 1, started: 2, state: 'in_progress' });
  assert.equal(moduleProgress(['a'], p).state, 'completed');
});
