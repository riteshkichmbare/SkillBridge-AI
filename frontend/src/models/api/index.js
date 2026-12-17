import { realApi } from './realApi';

// With VITE_USE_MOCK=true, sample data is used instead of the backend.
// Imported only then, so the real app does not download the sample data.
export const api = import.meta.env.VITE_USE_MOCK === 'true' ? (await import('./mockApi')).mockApi : realApi;
