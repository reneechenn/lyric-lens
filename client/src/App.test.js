import { render, screen } from '@testing-library/react';
import App from './App';

beforeEach(() => localStorage.clear());

test('first visit shows the landing page', () => {
  render(<App />);
  expect(screen.getByText(/Understand every song/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument();
});

test('returning listener who is not connected sees the landing page with demo', () => {
  localStorage.setItem('resonance.prefs.v1', JSON.stringify({ onboarded: true, native: 'en', target: 'en' }));
  render(<App />);
  expect(screen.getByRole('button', { name: /try the demo/i })).toBeInTheDocument();
});

test('settings saved under the old Lyric Lens name still load', () => {
  localStorage.setItem('lyriclens.prefs.v1', JSON.stringify({ onboarded: true, native: 'en', target: 'en' }));
  render(<App />);
  expect(screen.getByRole('button', { name: /try the demo/i })).toBeInTheDocument();
});
