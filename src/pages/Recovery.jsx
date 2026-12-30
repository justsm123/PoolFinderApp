import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import './Account.css';

export default function Recovery() {
  const { pathname, hash } = useLocation();
  const reset = pathname === '/reset-password';
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/member' + pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          reset
            ? { token: hash.slice(1), password: fields.get('password') }
            : { email: fields.get('email') },
        ),
      });
      const data = await response.json();
      if (response.ok && data.ok) setDone(true);
      else setError(data.error || 'Please try again.');
    } catch {
      setError('Could not reach the account service. Try again.');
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
              {reset
                ? 'Password changed. Log in with your new password.'
                : 'If an account matches that email, a reset link will arrive shortly. It expires in 30 minutes.'}
            </p>
          ) : (
            <>
              {reset ? (
                <label>
                  New password (12–128 characters)
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                  />
                </label>
              ) : (
                <label>
                  Account email
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
              )}
              {error && (
                <p role="alert">
                  {error}{' '}
                  <Link to="/contact?category=account">Contact support</Link>
                </p>
              )}
              <button disabled={busy} className="btn btn-primary">
                {busy
                  ? 'Please wait…'
                  : reset
                    ? 'Reset password'
                    : 'Send reset link'}
              </button>
              {reset && <Link to="/forgot-password">Request another link</Link>}
            </>
          )}
          {reset && done ? (
            <a href="/account">Log in</a>
          ) : (
            <Link to="/account">Back to login</Link>
          )}
        </form>
      </main>
    </>
  );
}
