import { useEffect } from 'react';
import { href, useRoute } from './lib/router';
import { Diagnostics } from './pages/Diagnostics';
import { Dictionary } from './pages/Dictionary';
import { Home } from './pages/Home';
import { Quiz } from './pages/Quiz';
import { Review } from './pages/Review';
import { Settings } from './pages/Settings';
import { Speaking } from './pages/Speaking';
import { WordPage } from './pages/WordPage';
import { stopSpeaking } from './speech/tts';

const TABS = [
  { path: '/', icon: '🏠', label: 'Hôm nay' },
  { path: '/quiz', icon: '✏️', label: 'Luyện tập' },
  { path: '/speak', icon: '🎙', label: 'Luyện nói' },
  { path: '/words', icon: '📖', label: 'Từ điển' },
  { path: '/settings', icon: '⚙️', label: 'Cài đặt' },
];

/** Which tab is highlighted for a given path. */
function tabFor(path: string) {
  if (path.startsWith('/word/')) return '/words';
  if (path === '/review') return '/';
  if (path === '/diagnostics') return '/settings';
  return path;
}

export function App() {
  const { path, params } = useRoute();
  const key = `${path}?${params.toString()}`;

  useEffect(() => {
    stopSpeaking();
    window.scrollTo(0, 0);
  }, [key]);

  let page;
  if (path === '/') page = <Home />;
  else if (path === '/review') page = <Review key={key} extra={Number(params.get('extra')) || 0} />;
  else if (path === '/quiz') page = <Quiz />;
  else if (path === '/speak') page = <Speaking />;
  else if (path === '/words') page = <Dictionary key={key} initialTopic={params.get('topic') ?? ''} />;
  else if (path.startsWith('/word/')) page = <WordPage id={decodeURIComponent(path.slice(6))} />;
  else if (path === '/settings') page = <Settings />;
  else if (path === '/diagnostics') page = <Diagnostics />;
  else
    page = (
      <div className="page">
        <p className="warning">Không tìm thấy trang.</p>
        <a className="btn" href={href('/')}>
          Về trang chính
        </a>
      </div>
    );

  const active = tabFor(path);
  return (
    <div className="app">
      <header className="topbar">
        <a href={href('/')} className="brand">
          <img src="icon.svg" alt="" width={26} height={26} />
          VNTalk
        </a>
        <span className="tagline">Embedded & IT English</span>
      </header>
      <main>{page}</main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <a key={t.path} href={href(t.path)} className={active === t.path ? 'active' : ''}>
            <span className="tab-icon" aria-hidden>
              {t.icon}
            </span>
            <span>{t.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
