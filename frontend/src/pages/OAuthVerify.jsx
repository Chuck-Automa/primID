import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const containerStyle = {
  padding: '76px 24px 100px',
};

const providerBtnStyle = (bg, color, border) => ({
  width: '100%',
  padding: '16px',
  fontSize: '16px',
  fontWeight: 600,
  background: bg,
  color,
  border: border || 'none',
  borderRadius: '10px',
  cursor: 'pointer',
  marginBottom: '12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
});

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function OAuthVerify() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const googleClientRef = useRef(null);

  const handleOAuth = useCallback(async (provider, token) => {
    setError('');
    setLoading(true);
    try {
      const resp = await api.post('/api/verify/oauth', { provider, token });
      login(resp.data.accessToken, resp.data.user);
      navigate('/profile');
    } catch (err) {
      setError(err.response?.data?.message || `${provider} sign-in failed.`);
    } finally {
      setLoading(false);
    }
  }, [login, navigate]);

  // Initialise Google token client (scope: openid only).
  // Access token flow — no code exchange, no client secret required.
  // Consent screen shows only "Know who you are on Google" with openid scope.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.oauth2) return;
      googleClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'openid',
        callback: (response) => {
          if (response.access_token) handleOAuth('google', response.access_token);
        },
      });
    };

    if (window.google?.accounts?.oauth2) {
      initGoogle();
    } else {
      const script = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (script) {
        script.addEventListener('load', initGoogle);
        return () => script.removeEventListener('load', initGoogle);
      }
    }
  }, [handleOAuth]);

  return (
    <div style={containerStyle}>
      <button
        onClick={() => navigate('/profile')}
        style={{ background: 'none', border: 'none', color: '#888', fontSize: '13px', cursor: 'pointer', padding: 0, marginBottom: '28px' }}
      >
        ← Back
      </button>

      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#1a1a2e', marginBottom: '8px' }}>
          Add Google or Apple
        </h1>
        <p style={{ fontSize: '14px', color: '#666', lineHeight: 1.6 }}>
          Connect a Google or Apple account as a sign-in method. Together with a verified phone
          number, it brings you to Tier 2.
        </p>
      </div>

      <div style={{ background: '#f8f9fa', borderRadius: '10px', padding: '16px', marginBottom: '28px' }}>
        <p style={{ fontSize: '12px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>
          What you get
        </p>
        <ul style={{ fontSize: '13px', color: '#555', paddingLeft: '16px', lineHeight: 1.8, margin: 0 }}>
          <li>A recovery path if you lose access to your phone number</li>
          <li>With both methods: Tier 2, sessions of up to 90 days, and the ability to issue attestations</li>
        </ul>
      </div>

      <button
        style={providerBtnStyle(
          GOOGLE_CLIENT_ID ? '#fff' : '#e8e8e8',
          GOOGLE_CLIENT_ID ? '#1a1a2e' : '#aaa',
          GOOGLE_CLIENT_ID ? '1.5px solid #ddd' : 'none'
        )}
        onClick={() => googleClientRef.current?.requestAccessToken()}
        disabled={loading || !GOOGLE_CLIENT_ID}
        title={GOOGLE_CLIENT_ID ? undefined : 'Add VITE_GOOGLE_CLIENT_ID to enable'}
      >
        <span style={{ fontSize: '18px' }}>G</span>
        Continue with Google
      </button>

      <button
        style={providerBtnStyle('#fff', '#1a1a2e', '1.5px solid #ddd')}
        onClick={() => handleOAuth('apple', 'apple_test_token')}
        disabled={loading}
      >
        <span style={{ fontSize: '18px' }}>🍎</span>
        Continue with Apple
      </button>

      {error && (
        <p style={{ color: '#c0392b', marginTop: '12px', fontSize: '14px', textAlign: 'center' }}>
          {error}
        </p>
      )}

      {loading && (
        <p style={{ color: '#888', marginTop: '12px', fontSize: '14px', textAlign: 'center' }}>
          Connecting…
        </p>
      )}
    </div>
  );
}
