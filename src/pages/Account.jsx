import { usePoolSearchContext } from '../context/PoolSearchContext';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAccount } from '../context/Account';
import './Account.css';

const options = {
  types: ['Public', 'Private Rental', 'Hotel', 'Community', 'Athletic Club'],
  features: [
    'Indoor',
    'Outdoor',
    'Heated',
    'Saltwater',
    'Lap Lanes',
    'Accessibility',
    'Kiddie Pool',
  ],
};
export default function Account() {
  const { pathname, state } = useLocation();
  const oasis = pathname === '/my-oasis';
  const { updateFilter, resetFilters } = usePoolSearchContext();
  const { user, request, offline } = useAccount();
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const prefs = draft ?? user?.preferences;

  function edit(changes) {
    setDraft({ ...prefs, ...changes });
    setSaved(false);
  }
  async function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    const credentials = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      if (!user)
        await request(register ? 'register' : 'login', 'POST', credentials);
      else if (action === 'logout') await request('logout', 'DELETE');
      else {
        await request('profile', 'PUT', prefs);
        resetFilters();
        for (const [key, value] of Object.entries(prefs))
          updateFilter(key, value);
        setSaved(true);
      }
      setDraft(null);
      setRegister(false);
      setVisible(false);
    } catch (err) {
      setError(err.message);
      if (!user) setDraft(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Navbar />
      <main className="account page-wrapper">
        <form onSubmit={submit} key={user?.id || 'guest'}>
          <div className="avatar">
            <UserRound />
          </div>
          <h1>
            {user
              ? 'Pool preferences'
              : register
                ? 'Create your account'
                : 'Welcome back'}
          </h1>
          <p>
            {user
              ? user.email
              : register
                ? 'Save your favorite pool types and features.'
                : oasis
                  ? 'Log in to access My Oasis.'
                  : 'Log in to use your saved search preferences.'}
          </p>
          {state?.passwordUpdated && !user && !register && (
            <p role="status">Password updated. Log in with your new password.</p>
          )}
          {offline && !user && (
            <p role="alert">Couldn’t restore your session. Try reloading.</p>
          )}
          {user ? (
            <>
              {Object.entries(options).map(([field, choices]) => (
                <fieldset key={field} disabled={busy}>
                  <legend>
                    {field === 'types'
                      ? 'Pool types · match any'
                      : 'Pool features · match all'}
                  </legend>
                  {choices.map((choice) => {
                    const selected = prefs[field].includes(choice);
                    return (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          edit({
                            [field]: selected
                              ? prefs[field].filter((v) => v !== choice)
                              : [...prefs[field], choice],
                          })
                        }
                      >
                        {selected ? '✓ ' : ''}
                        {choice}
                      </button>
                    );
                  })}
                </fieldset>
              ))}
              <label>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={prefs.openNow}
                  onChange={(e) => edit({ openNow: e.target.checked })}
                />{' '}
                Only show open pools
              </label>
            </>
          ) : (
            <>
              <label>
                Email address
                <input
                  required
                  type="email"
                  autoComplete="email"
                  name="email"
                  maxLength={254}
                  placeholder="you@example.com"
                />
              </label>
              <label htmlFor="password">Password</label>
              <div className="password">
                <input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder="At least 12 characters"
                />
                <button
                  type="button"
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </>
          )}
          {!user && !register && (
            <Link className="switch" to="/forgot-password">
              Forgot password?
            </Link>
          )}
          {error && <p role="alert">{error}</p>}
          {saved && (
            <p role="status">
              Preferences saved. <Link to="/search">Find matching pools →</Link>
            </p>
          )}
          <button disabled={busy} className="btn btn-primary" type="submit">
            {busy
              ? 'Please wait…'
              : user
                ? 'Save preferences'
                : register
                  ? 'Create account'
                  : 'Log in'}
          </button>
          {user ? (
            <button
              className="switch"
              disabled={busy}
              type="submit"
              value="logout"
            >
              Log out
            </button>
          ) : (
            <button
              className="switch"
              disabled={busy}
              type="button"
              onClick={() => {
                setRegister(!register);
                setError('');
              }}
            >
              {register
                ? 'Already registered? Log in'
                : 'New to PoolFinder? Create account'}
            </button>
          )}
        </form>
      </main>
    </>
  );
}
