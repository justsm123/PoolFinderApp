import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getPoolById } from '../data/pools';
import Navbar from '../components/layout/Navbar';
import './Account.css';

export default function Contact() {
  const [params] = useSearchParams();
  const pool = getPoolById(params.get('pool'));
  const [category, setCategory] = useState(
    pool || params.get('category') === 'listing'
      ? 'listing'
      : params.get('category') === 'account'
        ? 'account'
        : 'general',
  );
  const correction = category === 'listing';
  const [length, setLength] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          Object.fromEntries(new FormData(event.currentTarget)),
        ),
      });
      const data = await response.json();
      if (response.ok && data.ticket) setTicket(data.ticket);
      else setError(data.error || 'Please try again.');
    } catch {
      setError('Could not send your message. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Navbar />
      <main className="account page-wrapper">
        <form onSubmit={submit}>
          <h1>Contact us</h1>
          {ticket ? (
            <p role="status">
              Thanks! We received your message. Your reference number is{' '}
              {ticket}.
            </p>
          ) : (
            <>
              <p>
                Report a listing change or ask for help using PoolFinder. Please
                leave out passwords and payment details.
              </p>
              <label>
                Name (optional)
                <input name="name" autoComplete="name" maxLength={100} />
              </label>
              <label>
                Email
                <input name="email" type="email" required maxLength={254} />
              </label>
              <label>
                Inquiry category
                <select
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="general">General question</option>
                  <option value="listing">Pool listing or correction</option>

                  <option value="account">Account help</option>
                  <option value="feedback">Feedback</option>
                </select>
              </label>
              <label>
                Subject
                <input
                  name="subject"
                  defaultValue={
                    pool ? ('Correction: ' + pool.name).slice(0, 160) : ''
                  }
                  required
                  maxLength={160}
                  pattern=".*[^ ].*"
                />
              </label>
              <label>
                Related pool or URL (optional)
                <input
                  name="related"
                  maxLength={500}
                  defaultValue={pool ? pool.name + ' · /pool/' + pool.id : ''}
                />
              </label>
              <label>
                Message
                <textarea
                  name="message"
                  onChange={(e) => setLength(e.target.value.length)}
                  aria-describedby="remaining"
                  rows={6}
                  required
                  maxLength={2000}
                  placeholder={
                    correction
                      ? 'What should we change? Include the correct details and a source if you have one.'
                      : category === 'account'
                        ? 'Describe the problem and any error message. Never include passwords or reset links.'
                        : undefined
                  }
                />
              </label>
              <small id="remaining">{2000 - length} characters remaining</small>
              {error && <p role="alert">{error}</p>}
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Sending…' : 'Send message'}
              </button>
            </>
          )}
        </form>
      </main>
    </>
  );
}
