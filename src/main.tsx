import { createRoot } from 'react-dom/client';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
