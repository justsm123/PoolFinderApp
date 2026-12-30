import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import { useAccount } from '../context/Account';
import { POOL_TYPES } from '../data/pools';
import states from '../data/states.json';
import './Submissions.css';

const provinces = 'AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' ');
const amenities = [
  'Heated',
  'Indoor',
  'Outdoor',
  'Lap Lanes',
  'Lifeguards',
  'Parking',
  'Accessibility',
  'Diving Board',
  'Kiddie Pool',
  'Lockers',
  'Showers',
];
const labels = {
  Accessibility: 'ADA accessible',
  'Kiddie Pool': 'Kids’ area',
  Lockers: 'Locker rooms',
  Hotel: 'Resort / Hotel',
  Lap: 'Lap pool',
};

function validate(form, values) {
  const errors = {};
  for (const input of form.elements) {
    if (!input.name) continue;
    if (!input.validity.valid) errors[input.name] = input.validationMessage;
    else if (input.required && !input.value.trim())
      errors[input.name] = 'This field is required.';
    else if (
      input.type === 'url' &&
      input.value &&
      !input.value.startsWith('https://')
    )
      errors[input.name] = 'Use a full HTTPS link.';
  }
  if (
    !/^[0-9+(). x#-]{7,40}$/.test(values.submitterPhone) ||
    !/^[0-9]{7,18}$/.test(values.submitterPhone.replace(/\D/g, ''))
  )
    errors.submitterPhone = 'Enter a valid number with area code.';
  if ((values.lat == null) !== (values.lng == null))
    errors[values.lat == null ? 'lat' : 'lng'] =
      'Enter both coordinates or leave both blank.';
  if (values.state && values.zip) {
    const ca = provinces.includes(values.state);
    if (
      !(ca ? /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i : /^\d{5}(-\d{4})?$/).test(
        values.zip.trim(),
      )
    )
      errors.zip = ca
        ? 'Use a Canadian postal code.'
        : 'Use a five-digit ZIP or ZIP+4.';
  }
  return errors;
}

export default function SubmitPool() {
  const { user, pending } = useAccount();
  const [params] = useSearchParams();
  const id = params.get('edit');
  const endpoint = id
    ? '/api/my-submissions/' + encodeURIComponent(id)
    : '/api/pools/submit';
  const [draft, setDraft] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id || !user) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const item = await response.json();
        if (!controller.signal.aborted) {
          setPhotoCount(Math.max(1, item.images?.length || 0));
          setDraft(item);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, [id, endpoint, user]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [photoCount, setPhotoCount] = useState(1);
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  function field(name, label, options = {}) {
    const { choices, rows, optional, ...props } = options;
    const attributes = {
      name,
      required: !optional,
      'aria-invalid': !!errors[name],
      'aria-describedby': errors[name] ? name + '-error' : undefined,
      ...props,
      defaultValue:
        draft?.[name] ??
        (name.startsWith('photo')
          ? draft?.images?.[Number(name.slice(5))]
          : props.defaultValue),
    };
    return (
      <label className={rows ? 'span-two' : ''}>
        {label}
        {!optional && ' *'}
        {choices ? (
          <select {...attributes}>
            <option value="">Select…</option>
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {labels[choice] || states[choice] || choice}
              </option>
            ))}
          </select>
        ) : rows ? (
          <textarea rows={rows} {...attributes} />
        ) : (
          <input {...attributes} />
        )}
        {errors[name] && <small id={name + '-error'}>{errors[name]}</small>}
      </label>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const raw = new FormData(form);
    const data = Object.fromEntries(raw);
    data.verified = raw.has('verified');
    data.amenities = raw.getAll('amenities');
    data.images = [];
    for (let n = 0; n < photoCount; n++) {
      if (data['photo' + n]) data.images.push(data['photo' + n].trim());
      delete data['photo' + n];
    }
    for (const field of ['lat', 'lng'])
      data[field] = data[field] === '' ? null : Number(data[field]);
    function showErrors(fields) {
      setErrors(fields);
      const first = form.elements.namedItem(Object.keys(fields)[0]);
      if (first?.focus) first.focus();
      else
        form.querySelector('[role=alert]')?.scrollIntoView({ block: 'center' });
    }
    const invalid = validate(form, data);
    if (Object.keys(invalid).length) return showErrors(invalid);
    setBusy(true);
    setErrors({});
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (response.status !== 201 || !result.id)
        return showErrors(
          result.fields || { form: result.error || 'Please try again.' },
        );
      setReceipt(result);
      setToast(true);
      window.scrollTo(0, 0);
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel('pool-review');
        channel.postMessage('submitted');
        channel.close();
      }
    } catch {
      setErrors({
        form: 'Unable to confirm submission. Check your connection and try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="page-wrapper submissions">
        <div className="sub-wrap">
          {pending ? (
            <p role="status">Loading form…</p>
          ) : !user ? (
            <section className="receipt">
              <h1>List your pool</h1>
              <p>Log in to submit a pool and track its review.</p>
              <Link className="btn btn-primary" to="/account?next=submit-pool">
                Log in
              </Link>
            </section>
          ) : id && !draft ? (
            <p role="status">
              {failed
                ? 'This listing is unavailable for editing.'
                : 'Loading listing…'}{' '}
              <Link to="/dashboard">My Submissions</Link>
            </p>
          ) : receipt ? (
            <section className="receipt">
              <CheckCircle2 size={42} aria-hidden="true" />
              <h1>Pool submitted for review</h1>
              <p>
                An administrator will review the listing before it appears in
                public search.
              </p>
              <p>Submission reference ID</p>
              <strong>{receipt.id}</strong>
              <div>
                {receipt.tracked ? (
                  <Link className="btn btn-primary" to="/dashboard">
                    My Submissions
                  </Link>
                ) : (
                  <Link className="btn btn-primary" to="/">
                    Back to PoolFinder
                  </Link>
                )}
              </div>
              {toast && (
                <div className="sub-toast" role="status">
                  Submission received
                </div>
              )}
            </section>
          ) : (
            <>
              <div className="sub-heading">
                <div>
                  <h1>{id ? 'Edit your pool' : 'List your pool'}</h1>
                  {draft?.feedback && (
                    <p className="sub-feedback">
                      Reviewer feedback: {draft.feedback}
                    </p>
                  )}
                  <p>
                    Share your facility with local swimmers. We review every
                    listing before publication.
                  </p>
                </div>
                <Link to="/dashboard">My Submissions →</Link>
              </div>
              <p>Fields marked * are required.</p>
              <form onSubmit={submit} noValidate>
                <section>
                  <h2>Your contact details</h2>
                  <p>
                    Only reviewers see these details. They won’t appear on the
                    listing.
                  </p>
                  <div className="sub-grid">
                    {field('submitterName', 'Full name', {
                      autoComplete: 'name',
                      maxLength: 120,
                      defaultValue: user?.fullName || '',
                    })}
                    {field('submitterEmail', 'Email', {
                      type: 'email',
                      autoComplete: 'email',
                      maxLength: 254,
                      defaultValue: user?.email || '',
                    })}
                    {field('submitterPhone', 'Phone number', {
                      type: 'tel',
                      autoComplete: 'tel',
                      maxLength: 40,
                    })}
                    {field('submitterRole', 'Relationship to pool', {
                      choices: [
                        'Owner',
                        'Manager',
                        'Lifeguard / Staff',
                        'Other',
                      ],
                    })}
                  </div>
                </section>
                <section>
                  <h2>Pool details</h2>
                  <div className="sub-grid">
                    {field('name', 'Pool name', { maxLength: 150 })}
                    {field('type', 'Pool type', { choices: POOL_TYPES })}
                    {field('description', 'Description', {
                      rows: 4,
                      maxLength: 3000,
                      placeholder:
                        'Tell swimmers about access, facilities and restrictions.',
                    })}
                  </div>
                </section>
                <section>
                  <h2>Location</h2>
                  <div className="sub-grid">
                    {field('street', 'Street address', { maxLength: 200 })}
                    {field('city', 'City', { maxLength: 100 })}
                    {field('state', 'State / province', {
                      choices: [...Object.keys(states), ...provinces],
                    })}
                    {field('zip', 'ZIP / postal code', { maxLength: 10 })}
                    {field('lat', 'Latitude', {
                      type: 'number',
                      optional: true,
                      min: -90,
                      max: 90,
                      step: 'any',
                    })}
                    {field('lng', 'Longitude', {
                      type: 'number',
                      optional: true,
                      min: -180,
                      max: 180,
                      step: 'any',
                    })}
                  </div>
                  <p>
                    Leave both coordinates blank if you’re unsure. The map needs
                    an accurate pin.
                  </p>
                </section>
                <section>
                  <h2>Hours and pricing</h2>
                  <div className="sub-grid">
                    {field('hours', 'Operating hours', {
                      rows: 3,
                      maxLength: 1000,
                      placeholder: 'Mon–Fri 7 am–8 pm, Sat–Sun 9 am–5 pm',
                    })}
                    {field('pricing', 'Entry fee / day pass', {
                      maxLength: 200,
                      placeholder: 'Free or $8 per adult',
                    })}
                    {field('website', 'Website', {
                      type: 'url',
                      optional: true,
                      maxLength: 1000,
                      placeholder: 'https://',
                    })}
                    {field('bookingUrl', 'Booking link', {
                      type: 'url',
                      optional: true,
                      maxLength: 1000,
                      placeholder: 'https://',
                    })}
                  </div>
                </section>
                <section>
                  <h2>Amenities</h2>
                  <div className="sub-checks">
                    {amenities.map((a) => (
                      <label key={a}>
                        <input
                          type="checkbox"
                          name="amenities"
                          value={a}
                          defaultChecked={
                            draft?.features?.includes(a) ||
                            draft?.amenities?.includes(a)
                          }
                        />
                        {labels[a] || a}
                      </label>
                    ))}
                  </div>
                  {errors.amenities && <small>{errors.amenities}</small>}
                </section>
                <section>
                  <h2>Photos</h2>
                  <p>
                    Add up to five direct HTTPS image links you have permission
                    to share.
                  </p>
                  {Array.from({ length: photoCount }, (_, i) => (
                    <div key={i}>
                      {field('photo' + i, 'Image URL ' + (i + 1), {
                        type: 'url',
                        optional: true,
                        maxLength: 1000,
                        placeholder: 'https://',
                      })}
                    </div>
                  ))}
                  {errors.images && <small>{errors.images}</small>}
                  {photoCount < 5 && (
                    <button
                      type="button"
                      className="more-photo"
                      onClick={() => setPhotoCount(photoCount + 1)}
                    >
                      + Add another photo
                    </button>
                  )}
                </section>
                <section>
                  <label className="verify">
                    <input type="checkbox" name="verified" required />I confirm
                    I have the authority or accurate information to submit this
                    pool listing for review.
                  </label>
                  {errors.verified && <small>{errors.verified}</small>}
                  <p role="alert">
                    {errors.form ||
                      (Object.keys(errors).length
                        ? 'Check the highlighted fields above.'
                        : '')}
                  </p>
                  <button className="btn btn-primary" disabled={busy}>
                    {busy
                      ? 'Submitting…'
                      : id
                        ? 'Resubmit for review'
                        : 'Submit for review'}
                  </button>
                </section>
              </form>
            </>
          )}
        </div>
      </main>
    </>
  );
}
