import { createRoot } from 'react-dom/client';
import { lazy, Suspense } from 'react';
import './app/globals.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('无法找到应用挂载节点。');
}

const App =
  import.meta.env.MODE === 'pilot'
    ? lazy(() => import('./components/pilot/PilotApp'))
    : lazy(() => import('./app/page'));
createRoot(root).render(
  <Suspense
    fallback={
      <main>
        <output>正在加载工作台…</output>
      </main>
    }
  >
    <App />
  </Suspense>,
);
