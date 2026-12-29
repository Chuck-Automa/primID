import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import ProfileCard from '../ProfileCard';
import api from '../../services/api';

vi.mock('../../services/api');

test.each(['chuckforluck', '@chuckforluck'])('%s is shown with one @ and links to the right profile', async (handle) => {
  api.get = vi.fn().mockResolvedValue({ data: { user: { currentTier: 2, verificationHistory: [] } } });
  render(
    <MemoryRouter initialEntries={[`/id/telegram/${handle}`]}>
      <Routes><Route path="/id/:platform/:handle" element={<ProfileCard />} /></Routes>
    </MemoryRouter>
  );
  const shown = await screen.findByText('@chuckforluck');
  expect(shown.closest('a')).toHaveAttribute('href', 'https://t.me/chuckforluck');
});
