import { createRoot } from 'react-dom/client';
import { postData, username } from '../lib/platform';

const App = () => (
  <div style={{ fontFamily: 'system-ui', padding: 24 }}>
    <h1>paint</h1>
    <p>day {postData.day} · {username ?? 'logged out'}</p>
  </div>
);

createRoot(document.getElementById('root')!).render(<App />);
