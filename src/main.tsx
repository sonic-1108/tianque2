import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<App />);
// the script is here: the loading screen stays while the world is made ready (render/boot.ts)
(globalThis as any).__bootMsg = '准备场景';
