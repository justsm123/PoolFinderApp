import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import { useAccount } from '../context/Account';
import './Account.css';

export default function PasswordRecovery({ reset = false }) {
  const { clearSession } = useAccount();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const password = fields.get('password');
    if (reset && password !== fields.get('confirm')) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(
        reset ? '/api/reset-password' : '/api/forgot-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            reset ? { token, password } : { email: fields.get('email') },
          ),
        },
      );
      if (response.status !== 204) {
        const data = await response.json();
        setError(data.error || 'Please try again.');
        return;
      }
      if (reset) {
        clearSession();
        navigate('/account', {
          replace: true,
          state: { passwordUpdated: true },
        });
        return;
      }
      setDone(true);
    } catch {
      setError('Unable to reach the account service. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="account page-wrapper">
        <form onSubmit={submit}>
          <h1>{reset ? 'Choose a new password' : 'Forgot password?'}</h1>
          {done ? (
            <p role="status">
              If the address matches an account, check your email for a link
              valid for 30 minutes.
            </p>
          ) : reset && !token ? (
            <p role="alert">This link is incomplete.</p>
          ) : (
            <>
              {reset ? (
                <>
                  <label>
                    New password (12–128 characters)
                    <input
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                    />
                  </label>
                  <label>
                    Confirm new password
                    <input
                      name="confirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                    />
                  </label>
                </>
              ) : (
                <label>
                  Email address
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="btn btn-primary" disabled={busy}>
                {busy
                  ? 'Please wait…'
                  : reset
                    ? 'Update password'
                    : 'Send reset link'}
              </button>
            </>
          )}
          {reset && !done && (
            <Link className="switch" to="/forgot-password">
              Request another link
            </Link>
          )}
          <a className="switch" href="/account">
            Back to login
          </a>
        </form>
      </main>
    </>
  );
}
