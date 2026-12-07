import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './farm/farm.css';
import { createRoot } from 'react-dom/client';
import { App } from './farm/App';
import { store } from './farm/store';
import { startReport } from './lib/report';

startReport('game');

createRoot(document.getElementById('root')!).render(<App />);
void store.load();
