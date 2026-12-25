import { render } from 'preact';
import '@fontsource/syne/latin-400.css';
import '@fontsource/syne/latin-ext-400.css';
import '@fontsource/syne/latin-600.css';
import '@fontsource/syne/latin-ext-600.css';
import '@fontsource/syne/latin-700.css';
import '@fontsource/syne/latin-ext-700.css';
import '@fontsource/syne/latin-800.css';
import '@fontsource/syne/latin-ext-800.css';
import '@fontsource/dm-mono/latin-300.css';
import '@fontsource/dm-mono/latin-ext-300.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-ext-400.css';
import '@fontsource/dm-mono/latin-500.css';
import '@fontsource/dm-mono/latin-ext-500.css';
import './ui/tokens.css';
import './ui/styles.css';
import { SporDB } from './db/db';
import { boot } from './db/migrate';
import { initStore, flush, toData, getState } from './db/store';
import { App } from './App';
import { Recovery, Fatal } from './ui/Recovery';
import { scheduleNotifications } from './features/settings/SettingsPage';
import { registerSW } from 'virtual:pwa-register';

const root = document.getElementById('app')!;
const db = new SporDB();

// Testler ve hata ayıklama için
Object.assign(window, {
  __spor: {
    flush, data: () => toData(), state: () => getState(),
    meta: async (k: string) => (await db.meta.get(k))?.value,
  },
});

try {
  const r = await boot(db, localStorage);
  if (r.kind === 'corrupt') render(<Recovery raw={r.raw} db={db} />, root);
  else {
    initStore(db, r.data);
    render(<App />, root);
    scheduleNotifications();
  }
} catch (err) {
  console.error(err);
  render(<Fatal err={err} />, root);
}

if ('serviceWorker' in navigator && !import.meta.env.DEV) registerSW({ immediate: true });
