import { homeView } from './home.js';
import { catalogView, moduleView, lessonView, hakikatView } from './learn.js';
import { moreView } from './more.js';
import { settingsView } from './settings.js';
import { sourcesView } from './sources.js';
import { offlineView } from './offline.js';
import { aboutView } from './about.js';
import { ritualHubView, ritualSessionView } from './ritual.js';
import { onboardingView, journeyListView, journeyFormView } from './journeys.js';
import { checklistView, agendaListView, agendaFormView } from './prepare.js';
import { journalListView, journalEditorView, vaultView } from './journal.js';
import { duaListView, duaDetailView, tasbihView } from './dua.js';
import { safetyView, safetyCardView } from './safety.js';
import { searchView, bookmarksView, backupView } from './tools.js';
import { phrasesView, phraseLargeView } from './phrases.js';
import { programView } from './program.js';
import { prayerView, qiblaView } from './prayer.js';
import { sitesView, siteDetailView, fiqhView } from './explore.js';
import { simulatorView } from './simulator.js';
import { sim3dView } from './sim3d.js';
import { mapsListView, mapDetailView } from './maps.js';
import { notFoundView } from './notfound.js';

export const routes = [
  { path: '/', tab: 'beranda', view: homeView },
  { path: '/belajar', tab: 'belajar', view: catalogView },
  { path: '/belajar/hakikat', tab: 'belajar', view: hakikatView },
  { path: '/belajar/:moduleId', tab: 'belajar', view: moduleView },
  { path: '/belajar/:moduleId/:lessonId', tab: 'belajar', view: lessonView },
  { path: '/ibadah', tab: 'ibadah', view: ritualHubView },
  { path: '/ibadah/sesi/:id', tab: 'ibadah', view: ritualSessionView },
  { path: '/doa', tab: 'ibadah', view: duaListView },
  { path: '/doa/:id', tab: 'ibadah', view: duaDetailView },
  { path: '/tasbih', tab: 'ibadah', view: tasbihView },
  { path: '/jurnal', tab: 'jurnal', view: journalListView },
  { path: '/jurnal/baru', tab: 'jurnal', view: journalEditorView },
  { path: '/jurnal/brankas', tab: 'jurnal', view: vaultView },
  { path: '/jurnal/:id', tab: 'jurnal', view: journalEditorView },
  { path: '/bantuan', tab: 'lainnya', view: safetyView },
  { path: '/bantuan/kartu/:type', tab: 'lainnya', view: safetyCardView },
  { path: '/lainnya', tab: 'lainnya', view: moreView },
  { path: '/mulai', tab: 'beranda', view: onboardingView },
  { path: '/persiapan', tab: 'lainnya', view: checklistView },
  { path: '/agenda', tab: 'lainnya', view: agendaListView },
  { path: '/agenda/baru', tab: 'lainnya', view: agendaFormView },
  { path: '/agenda/:id', tab: 'lainnya', view: agendaFormView },
  { path: '/perjalanan', tab: 'lainnya', view: journeyListView },
  { path: '/perjalanan/baru', tab: 'lainnya', view: journeyFormView },
  { path: '/perjalanan/:id', tab: 'lainnya', view: journeyFormView },
  { path: '/pengaturan', tab: 'lainnya', view: settingsView },
  { path: '/cari', tab: null, view: searchView },
  { path: '/frasa', tab: 'lainnya', view: phrasesView },
  { path: '/program', tab: 'jurnal', view: programView },
  { path: '/salat', tab: 'ibadah', view: prayerView },
  { path: '/sirah', tab: 'belajar', view: sitesView },
  { path: '/sirah/:id', tab: 'belajar', view: siteDetailView },
  { path: '/fikih', tab: 'belajar', view: fiqhView },
  { path: '/simulasi', tab: 'belajar', view: simulatorView },
  { path: '/simulasi/3d', tab: 'belajar', view: sim3dView },
  { path: '/peta', tab: 'lainnya', view: mapsListView },
  { path: '/peta/:id', tab: 'lainnya', view: mapDetailView },
  { path: '/kiblat', tab: 'ibadah', view: qiblaView },
  { path: '/frasa/:id', tab: 'lainnya', view: phraseLargeView },
  { path: '/tanda', tab: 'lainnya', view: bookmarksView },
  { path: '/cadangan', tab: 'lainnya', view: backupView },
  { path: '/sumber', tab: 'lainnya', view: sourcesView },
  { path: '/offline', tab: 'lainnya', view: offlineView },
  { path: '/tentang', tab: 'lainnya', view: aboutView },
];

export const notFound = { tab: null, view: notFoundView };
