import { useEffect, useState } from 'preact/hooks';
import { useBox } from './ui/signals';
import { currentPage, switchPage, type Page } from './ui/nav';
import { Sheet } from './ui/sheet';
import { Toast } from './ui/toast';
import { RestTimer } from './ui/timer';
import { onSaveError, ui, useStore } from './db/store';
import { sessionFor } from './db/queries';
import { useWakeLock } from './ui/wakelock';
import { today } from './ui/common';
import { Home } from './features/home/Home';
import { TrackPage } from './features/progress/TrackPage';
import { EditPage } from './features/edit/EditPage';
import { SettingsPage, exportData } from './features/settings/SettingsPage';

const NAV: { page: Page; label: string; icon: preact.JSX.Element }[] = [
  { page: 'home', label: 'BUGÜN', icon: <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg> },
  { page: 'track', label: 'GELİŞİM', icon: <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg> },
  { page: 'edit', label: 'DÜZENLE', icon: <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg> },
  { page: 'settings', label: 'AYARLAR', icon: <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg> },
];

function SaveError() {
  const [on, setOn] = useState(ui.saveError);
  useEffect(() => onSaveError(setOn), []);
  return (
    <div class={`save-error${on ? ' show' : ''}`} id="save-error" role="alert">
      <div class="save-error-text"><b>Kaydedilemedi.</b> Telefonun depolama alanı dolu olabilir. Son girdiklerin yalnızca açık sayfada duruyor; uygulamayı kapatmadan dışa aktar.</div>
      <button onClick={exportData}>Dışa aktar</button>
    </div>
  );
}

/** Bugünkü antrenman sürerken ekran açık kalır */
function KeepAwake() {
  const s = useStore();
  const ses = sessionFor(s, useBox(today));
  useWakeLock(!!ses?.startedAt && !ses.finishedAt);
  return null;
}

export function App() {
  const page = useBox(currentPage);
  return (
    <>
      <div class="app">
        {page === 'home' && <Home />}
        {page === 'track' && <TrackPage />}
        {page === 'edit' && <EditPage />}
        {page === 'settings' && <SettingsPage />}
        <nav class="bottom-nav" aria-label="Ana menü">
          {NAV.map(n => (
            <button key={n.page} class={`nav-btn${page === n.page ? ' active' : ''}`} id={`nav-${n.page}`}
              aria-current={page === n.page ? 'page' : undefined} onClick={() => switchPage(n.page)}>
              {n.icon}{n.label}
            </button>
          ))}
        </nav>
      </div>
      <RestTimer />
      <Sheet />
      <Toast />
      <SaveError />
      <KeepAwake />
    </>
  );
}
