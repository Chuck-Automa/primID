import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Profile from '../Profile';

vi.mock('../../services/api');
import api from '../../services/api';

const mockLogout = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ logout: mockLogout }),
}));

// useNavigate must be mocked since we're not in a real router context
const mockNavigate = vi.fn();
vi.mock('react-router', async () => ({
  ...await vi.importActual('react-router'),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ state: null }),
}));

function makeUser(overrides = {}) {
  return {
    id: 'uid-profile-test',
    phoneVerified: true,
    phoneVerifiedAt: '2024-01-01T00:00:00.000Z',
    oauthProvider: 'google',
    oauthVerifiedAt: '2024-02-01T00:00:00.000Z',
    biometricEverUsed: false,
    zkPassportVerified: false,
    zkEmailVerified: false,
    pohVerified: false,
    ecointerVerified: false,
    currentTier: 2,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-02-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderProfile() {
  return render(
    <MemoryRouter>
      <Profile />
    </MemoryRouter>
  );
}

// Profile calls api.get twice: /api/user/me and /api/social-accounts.
// This helper mocks both so socialAccounts state is never set to undefined.
function mockProfileGet(userOverrides = {}) {
  api.get = vi.fn().mockImplementation((url) => {
    if (url === '/api/social-accounts') {
      return Promise.resolve({ data: { accounts: [] } });
    }
    return Promise.resolve({ data: { user: makeUser(userOverrides) } });
  });
}

describe('Profile page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('shows loading state initially', () => {
    api.get = vi.fn().mockReturnValue(new Promise(() => {})); // never resolves
    renderProfile();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test('renders tier badge and tier name after load', async () => {
    mockProfileGet();
    renderProfile();
    await waitFor(() => expect(screen.getByRole('heading', { name: /^Profile$/i })).toBeInTheDocument());
    expect(screen.getAllByText('▲').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Tier 2').length).toBeGreaterThanOrEqual(1);
  });

  test('shows "Done" for completed tiers', async () => {
    mockProfileGet();
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));
    // Both methods are complete, so Tier 3 and Tier 2 are both done
    const doneMarkers = screen.getAllByText(/✓ Done/);
    expect(doneMarkers.length).toBeGreaterThanOrEqual(2);
  });

  test('shows user ID and member since date', async () => {
    mockProfileGet();
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));
    expect(screen.getByText(/uid-profile-test/)).toBeInTheDocument();
    expect(screen.getByText(/Member since/)).toBeInTheDocument();
  });

  test('logout button calls logout and navigates to login', async () => {
    mockProfileGet();
    renderProfile();
    await waitFor(() => screen.getByText(/Log out/i));
    fireEvent.click(screen.getByText(/Log out/i));

    await waitFor(() => expect(mockLogout).toHaveBeenCalled());
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  test('shows error state when API call fails', async () => {
    api.get = vi.fn().mockRejectedValue(new Error('Network error'));
    renderProfile();
    await waitFor(() => expect(screen.getByText(/Failed to load profile/i)).toBeInTheDocument());
  });

  test('shows upgrade prompts for Tier 3 user', async () => {
    mockProfileGet({ currentTier: 3, oauthVerifiedAt: null, oauthProvider: null });
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));
    expect(screen.getByText(/Add Google or Apple/i)).toBeInTheDocument();
  });

  test('phone-only Tier 3 user sees only the Google/Apple card', async () => {
    mockProfileGet({ currentTier: 3, oauthVerifiedAt: null, oauthProvider: null });
    renderProfile();
    expect(await screen.findByText('Add Google or Apple')).toBeInTheDocument();
    expect(screen.queryByText('Add your phone number')).not.toBeInTheDocument();
  });

  test('OAuth-only Tier 3 user sees only the phone card, which opens phone verification', async () => {
    mockProfileGet({ currentTier: 3, phoneVerified: false, phoneVerifiedAt: null });
    renderProfile();
    fireEvent.click(await screen.findByText('Add your phone number'));
    expect(mockNavigate).toHaveBeenCalledWith('/verify/phone', { state: { from: '/profile' } });
    expect(screen.queryByText('Add Google or Apple')).not.toBeInTheDocument();
  });

  test.each([
    ['Google only', { currentTier: 3, phoneVerified: false, phoneVerifiedAt: null }],
    ['phone only', { currentTier: 3, oauthVerifiedAt: null, oauthProvider: null }],
  ])('%s: Tier 3 is done and Tier 2 is not', async (_name, fields) => {
    mockProfileGet(fields);
    renderProfile();
    expect(await screen.findByTestId('tier-row-3')).toHaveTextContent('✓ Done');
    expect(screen.getByTestId('tier-row-2')).toHaveTextContent('Not yet');
  });

  test('never renders raw phone number or oauthSub', async () => {
    mockProfileGet({ phoneNumber: '+15555551234', oauthSub: 'google|abc' });
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));
    expect(screen.queryByText('+15555551234')).not.toBeInTheDocument();
    expect(screen.queryByText('google|abc')).not.toBeInTheDocument();
  });

  test('clicking a completed method row navigates to its verification screen (re-verify)', async () => {
    mockProfileGet(); // currentTier 2, phoneVerified true, oauthVerifiedAt set — both rows completed
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));

    fireEvent.click(screen.getByTestId('method-row-phone'));
    expect(mockNavigate).toHaveBeenCalledWith('/verify/phone', { state: { from: '/profile' } });

    fireEvent.click(screen.getByTestId('method-row-oauth'));
    expect(mockNavigate).toHaveBeenCalledWith('/verify/oauth', { state: { from: '/profile' } });
  });

  test('clicking an incomplete method row navigates to its verification screen', async () => {
    mockProfileGet({ currentTier: 3, oauthVerifiedAt: null, oauthProvider: null });
    renderProfile();
    await waitFor(() => screen.getByRole('heading', { name: /^Profile$/i }));

    fireEvent.click(screen.getByTestId('method-row-oauth'));
    expect(mockNavigate).toHaveBeenCalledWith('/verify/oauth', { state: { from: '/profile' } });
  });

  test('clicking the Tier 2 upgrade card navigates to /verify/oauth', async () => {
    mockProfileGet({ currentTier: 3, oauthVerifiedAt: null, oauthProvider: null });
    renderProfile();
    await waitFor(() => screen.getByText(/Add Google or Apple/i));

    fireEvent.click(screen.getByText(/Add Google or Apple/i));
    expect(mockNavigate).toHaveBeenCalledWith('/verify/oauth', { state: { from: '/profile' } });
  });

  test('clicking a social handle listing navigates to its details page when shareable', async () => {
    api.get = vi.fn().mockImplementation((url) => {
      if (url === '/api/social-accounts') {
        return Promise.resolve({ data: { accounts: [{ id: 'sa-1', platform: 'github', handle: 'chuck-dev' }] } });
      }
      return Promise.resolve({ data: { user: makeUser({ currentTier: 2 }) } });
    });
    renderProfile();
    await waitFor(() => screen.getByText('GitHub'));

    fireEvent.click(screen.getByText('GitHub'));
    expect(mockNavigate).toHaveBeenCalledWith('/id/github/chuck-dev', { state: { from: '/profile' } });
  });

  test('social handle listing is not clickable for a Tier 3 user (cannot share)', async () => {
    api.get = vi.fn().mockImplementation((url) => {
      if (url === '/api/social-accounts') {
        return Promise.resolve({ data: { accounts: [{ id: 'sa-1', platform: 'github', handle: 'chuck-dev' }] } });
      }
      return Promise.resolve({ data: { user: makeUser({ currentTier: 3, oauthVerifiedAt: null, oauthProvider: null }) } });
    });
    renderProfile();
    await waitFor(() => screen.getByText('GitHub'));

    fireEvent.click(screen.getByText('GitHub'));
    expect(mockNavigate).not.toHaveBeenCalledWith(expect.stringMatching(/^\/id\//));
  });
});
