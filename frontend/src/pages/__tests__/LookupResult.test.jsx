import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import LookupResult from '../LookupResult';
import api from '../../services/api';

vi.mock('../../services/api');

// The second case is what an API still on the previous release sends.
test.each([
  [['base_method_verified', 'base_method_verified'], 'Sign-in method verified'],
  [['oauth_verified', 'phone_verified'], 'Verification completed'],
])('history %j never names a sign-in method', async (events, label) => {
  api.get = vi.fn().mockResolvedValue({ data: { user: {
    currentTier: 2,
    verificationHistory: events.map((event, i) => ({ event, tier: 2 + i, at: '2026-01-01T00:00:00Z' })),
  } } });
  const { container } = render(
    <MemoryRouter initialEntries={['/lookup/github/octocat']}>
      <Routes><Route path="/lookup/:platform/:handle" element={<LookupResult />} /></Routes>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByText(/Verification history/));
  expect(screen.getAllByText(label)).toHaveLength(2);
  expect(container).not.toHaveTextContent(/phone|oauth|google|apple/i);
});
