import { useState } from 'react';
import Navbar from '../components/layout/Navbar';
import { useAccount } from '../context/Account';
import './Account.css';

export default function Contact() {
  const { user } = useAccount();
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
                Report a listing change or ask for help with your account.
                Please leave out passwords and payment details.
              </p>
              <label>
                Name (optional)
                <input name="name" autoComplete="name" maxLength={100} />
              </label>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  defaultValue={user?.email}
                />
              </label>
              <label>
                Inquiry category
                <select name="category">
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
                  required
                  maxLength={160}
                  pattern=".*[^ ].*"
                />
              </label>
              <label>
                Related pool or URL (optional)
                <input name="related" maxLength={500} />
              </label>
              <label>
                Message
                <textarea name="message" rows={6} required maxLength={2000} />
              </label>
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
