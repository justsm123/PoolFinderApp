import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import { useAccount } from '../context/Account';
import './Submissions.css';

const statuses = {
  pending: 'Pending Review',
  approved: 'Approved & Live',
  rejected: 'Needs Changes / Rejected',
};

export default function MySubmissions() {
  const { user, pending } = useAccount();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/my-submissions', {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setItems(data.items);
        setError('');
      } catch {
        if (!controller.signal.aborted)
          setError('Unable to load submissions. Refresh or log in again.');
      }
    }
    load();
    window.addEventListener('focus', load);
    return () => {
      controller.abort();
      window.removeEventListener('focus', load);
    };
  }, [user]);
  return (
    <>
      <Navbar />
      <main className="page-wrapper submissions">
        <div className="sub-wrap">
          <div className="sub-heading">
            <h1>My Submissions</h1>
            <Link to="/submit-pool">List your pool →</Link>
          </div>
          {pending ? (
            <p role="status">Loading account…</p>
          ) : !user ? (
            <section>
              <Link to="/account">Log in</Link> to track listings submitted
              through your account.
            </section>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : !items ? (
            <p role="status">Loading submissions…</p>
          ) : !items.length ? (
            <section>
              You haven’t submitted a pool with this account yet.
            </section>
          ) : (
            items.map((item) => (
              <section key={item.id}>
                <div className="sub-heading">
                  <h2>{item.name}</h2>
                  <strong className={'sub-status ' + item.status}>
                    {statuses[item.status]}
                  </strong>
                </div>
                <p>{item.address}</p>
                <p>
                  Submitted {new Date(item.submitted_at).toLocaleDateString()} ·{' '}
                  {item.id}
                </p>
                {item.feedback && (
                  <p className="sub-feedback">
                    <b>Reviewer feedback</b>
                    <br />
                    {item.feedback}
                  </p>
                )}
                {item.status === 'rejected' && (
                  <Link to={'/submit-pool?edit=' + encodeURIComponent(item.id)}>
                    Edit and resubmit
                  </Link>
                )}
                {item.status === 'approved' && (
                  <Link to={'/pool/' + item.id}>View published listing →</Link>
                )}
              </section>
            ))
          )}
        </div>
      </main>
    </>
  );
}
