import { test as base, expect } from '@playwright/test';

/** Existing users: skip first-launch onboarding (mirrors the app's own flag). */
export const markOnboarded = () => { try { localStorage.setItem('rh.onboarded', '1'); } catch { /* ignore */ } };

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(markOnboarded);
    await use(context);
  },
});

export async function newCtx(browser, opts) {
  const c = await browser.newContext(opts);
  await c.addInitScript(markOnboarded);
  return c;
}

export { expect };
