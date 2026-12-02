import { test, expect } from './fixtures.mjs';
import AxeBuilder from '@axe-core/playwright';

const ROUTES = ['#/', '#/mulai', '#/belajar', '#/belajar/m10', '#/belajar/m10/lesson-m10-01', '#/belajar/hakikat', '#/ibadah', '#/doa', '#/doa/talbiyah',
  '#/tasbih', '#/jurnal', '#/jurnal/baru', '#/jurnal/brankas', '#/bantuan', '#/bantuan/kartu/hotel', '#/persiapan', '#/agenda', '#/perjalanan/baru',
  '#/lainnya', '#/pengaturan', '#/offline', '#/sumber', '#/tentang', '#/cari?q=sai', '#/tanda', '#/cadangan', '#/frasa', '#/program', '#/salat',
  '#/kiblat', '#/sirah', '#/sirah/kabah', '#/fikih', '#/simulasi', '#/peta', '#/peta/masjidil-haram'];

for (const scheme of ['light', 'dark']) {
  test(`axe WCAG 2.x A/AA: no violations (${scheme})`, async ({ page }) => {
    test.setTimeout(120000);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./#/ibadah');
    await page.locator('#start-session').click();
    await expect(page.locator('#step-next')).toBeVisible();
    const routes = [...ROUTES, new URL(page.url()).hash];
    const found = [];
    for (const r of routes) {
      await page.goto('./' + r);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('#preloader')).toHaveCount(0);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of res.violations) found.push(`${r} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    }
    expect(found).toEqual([]);
  });
}
