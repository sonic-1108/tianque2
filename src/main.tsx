import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<App />);
// the script is here: the loading screen in index.html goes
document.getElementById('boot')?.remove();
