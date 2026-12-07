import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/grandstander/500.css';
import '@fontsource/grandstander/700.css';
import '@fontsource/grandstander/900.css';
import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import '@fontsource/m-plus-rounded-1c/latin-900.css';
import './farm/farm.css';
import './farm/looks.css';
import { createRoot } from 'react-dom/client';
import { App } from './farm/App';
import { store } from './farm/store';
import { startReport } from './lib/report';

startReport('game');

createRoot(document.getElementById('root')!).render(<App />);
void store.load();
