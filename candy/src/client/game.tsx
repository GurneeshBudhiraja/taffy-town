import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/dm-sans';
import './farm/farm.css';
import { createRoot } from 'react-dom/client';
import { App } from './farm/App';
import { store } from './farm/store';
import { startReport } from './lib/report';

startReport('game');

createRoot(document.getElementById('root')!).render(<App />);
void store.load();
