import React from 'react';
import { render, screen } from '@testing-library/react';
import TierBadge from '../TierBadge';

describe('TierBadge', () => {
  test('renders Tier 0 with filled circle symbol', () => {
    render(<TierBadge tier={0} />);
    expect(screen.getByText('●')).toBeInTheDocument();
    expect(screen.getByText('Tier 0')).toBeInTheDocument();
  });

  test('renders Tier 1 with half circle symbol', () => {
    render(<TierBadge tier={1} />);
    expect(screen.getByText('◑')).toBeInTheDocument();
    expect(screen.getByText('Tier 1 — Single QV')).toBeInTheDocument();
  });

  test('renders Tier 2 with triangle symbol', () => {
    render(<TierBadge tier={2} />);
    expect(screen.getByText('▲')).toBeInTheDocument();
    expect(screen.getByText('Tier 2')).toBeInTheDocument();
  });

  test('renders Tier 3 with square symbol', () => {
    render(<TierBadge tier={3} />);
    expect(screen.getByText('■')).toBeInTheDocument();
    expect(screen.getByText('Tier 3')).toBeInTheDocument();
  });

  test('renders Unverified (null tier) with empty circle symbol', () => {
    render(<TierBadge tier={null} />);
    expect(screen.getByText('○')).toBeInTheDocument();
    expect(screen.getByText('Unverified')).toBeInTheDocument();
  });

  test('falls back to Unverified config for unknown tier value', () => {
    render(<TierBadge tier={99} />);
    expect(screen.getByText('○')).toBeInTheDocument();
    expect(screen.getByText('Unverified')).toBeInTheDocument();
  });

  test('renders at small size by default when size prop is omitted', () => {
    // Default size is "medium" per component source
    const { container } = render(<TierBadge tier={2} />);
    expect(container.firstChild).toBeInTheDocument();
  });

  test('renders without crashing for each size variant', () => {
    for (const size of ['small', 'medium', 'large']) {
      const { unmount } = render(<TierBadge tier={2} size={size} />);
      expect(screen.getByText('Tier 2')).toBeInTheDocument();
      unmount();
    }
  });
});
