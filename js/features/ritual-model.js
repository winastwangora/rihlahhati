// Ritual session model and reducer — PRD FR-05/FR-06, §7.4. Pure.
import { MAX, increment, undo } from './counter.js';

export const SESSION_STATUSES = ['draft', 'active', 'paused', 'completed', 'archived'];
export const STEP_STATUSES = ['not_started', 'in_progress', 'user_marked_done'];
export const STEPS = ['ihram', 'tawaf', 'sai', 'tahallul', 'selesai'];

export function newSession({ id, journeyId = null, now }) {
  return {
    id,
    journeyId,
    status: 'active',
    activeStep: STEPS[0],
    steps: Object.fromEntries(STEPS.map((s, i) => [s, i === 0 ? 'in_progress' : 'not_started'])),
    tawafCount: 0,
    saiCount: 0,
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };
}

const COUNTERS = { tawaf: 'tawafCount', sai: 'saiCount' };

/**
 * Apply an action. Returns the next session, or the SAME object when the action
 * is a no-op (e.g. +1 at 7/7) so callers can skip writing.
 * Does not touch revision/updatedAt — the store does that on commit.
 */
export function reduce(session, action) {
  const s = session;
  const editable = s.status === 'active';
  switch (action.type) {
    case 'counter/inc':
    case 'counter/undo':
    case 'counter/reset': {
      const field = COUNTERS[action.counter];
      if (!field || !editable) return s;
      const cur = s[field];
      const next = action.type === 'counter/inc' ? increment(cur) : action.type === 'counter/undo' ? undo(cur) : 0;
      if (next === cur) return s;
      const steps = { ...s.steps };
      if (steps[action.counter] === 'not_started') steps[action.counter] = 'in_progress';
      return { ...s, [field]: next, steps };
    }
    case 'step/goto': {
      if (!editable || !STEPS.includes(action.step) || action.step === s.activeStep) return s;
      const steps = { ...s.steps };
      if (steps[action.step] === 'not_started') steps[action.step] = 'in_progress';
      return { ...s, activeStep: action.step, steps };
    }
    case 'step/mark': {
      if (!editable || !STEPS.includes(action.step) || !STEP_STATUSES.includes(action.status)) return s;
      if (s.steps[action.step] === action.status) return s;
      return { ...s, steps: { ...s.steps, [action.step]: action.status } };
    }
    case 'session/pause':
      return s.status === 'active' ? { ...s, status: 'paused' } : s;
    case 'session/resume':
      return s.status === 'paused' ? { ...s, status: 'active' } : s;
    case 'session/complete':
      return s.status === 'active' || s.status === 'paused'
        ? { ...s, status: 'completed', steps: { ...s.steps, selesai: 'user_marked_done' } }
        : s;
    case 'session/archive':
      return s.status === 'completed' || s.status === 'paused' ? { ...s, status: 'archived' } : s;
    default:
      return s;
  }
}

export function stepIndex(step) {
  return STEPS.indexOf(step);
}

export function adjacentStep(step, dir) {
  const i = stepIndex(step) + dir;
  return i >= 0 && i < STEPS.length ? STEPS[i] : null;
}

export { MAX };
