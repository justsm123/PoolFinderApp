import { afterEach, expect, rs, test } from '@rstest/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

afterEach(() => {
  cleanup();
  rs.restoreAllMocks();
});

function open(path, user, data) {
  rs.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const api = rs.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    return {
      ok: true,
      status: url === '/api/pools/submit' ? 201 : 200,
      json: async () => (url === '/api/member/profile' ? { user } : data),
    };
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return api;
}

test('guests must sign in before submitting', async () => {
  open('/submit-pool', null);
  await screen.findByText('Log in to submit a pool and track its review.');
  expect(screen.queryByText('Submit for review')).toBeNull();
  expect(
    document.querySelector('a[href="/account?next=submit-pool"]'),
  ).toBeTruthy();
});

test('member submission needs confirmation and sends only the proposed listing', async () => {
  const api = open(
    '/submit-pool',
    { id: 1 },
    {
      id: 'pool-reference',
      status: 'pending',
      tracked: true,
    },
  );
  const submit = await screen.findByRole('button', {
    name: 'Submit for review',
  });
  const form = submit.form;
  const fields = {
    submitterName: 'Jo Rivera',
    submitterEmail: 'jo@example.invalid',
    submitterPhone: '4045550188',
    submitterRole: 'Owner',
    name: 'Garden pool',
    type: 'Public',
    description: 'Outdoor pool',
    street: '1 Main St',
    city: 'Atlanta',
    state: 'GA',
    zip: '30312',
    hours: 'Daily, 8–6',
    pricing: 'Free',
    photo0: 'https://example.org/pool.jpg',
  };
  for (const [name, value] of Object.entries(fields))
    fireEvent.change(form.elements.namedItem(name), { target: { value } });
  fireEvent.click(submit);
  expect(api.mock.calls.some(([url]) => url === '/api/pools/submit')).toBe(
    false,
  );
  fireEvent.click(form.elements.namedItem('verified'));
  fireEvent.click(submit);
  expect(await screen.findByText('pool-reference')).toBeVisible();
  const [, request] = api.mock.calls.find(
    ([url]) => url === '/api/pools/submit',
  );
  const body = JSON.parse(request.body);
  expect(body.images).toEqual([fields.photo0]);
  expect(body.lat).toBeNull();
  expect(body.lng).toBeNull();
  expect(body.verified).toBe(true);
  expect(body).not.toHaveProperty('status');
  expect(body).not.toHaveProperty('submitted_by');
});

test('member contact information is filled and photo fields are capped at five', async () => {
  open('/submit-pool', {
    id: 1,
    fullName: 'Jo Rivera',
    email: 'jo@example.invalid',
  });
  expect(await screen.findByDisplayValue('Jo Rivera')).toBeVisible();
  expect(screen.getByDisplayValue('jo@example.invalid')).toBeVisible();
  for (let i = 1; i < 5; i++)
    fireEvent.click(screen.getByText(/Add another photo/));
  expect(screen.queryByText(/Add another photo/)).toBeNull();
  expect(screen.getAllByLabelText(/Image URL/)).toHaveLength(5);
});

test('submission history shows reviewer feedback only to signed-in members', async () => {
  open(
    '/dashboard',
    { id: 1 },
    {
      items: [
        {
          id: 'test-reference',
          status: 'rejected',
          name: 'Garden Pool',
          feedback: 'Check Sunday hours',
          submitted_at: '2026-12-27T12:00:00Z',
        },
      ],
    },
  );
  expect(await screen.findByText(/Check Sunday hours/)).toBeVisible();
  expect(screen.getByText('Needs Changes / Rejected')).toBeVisible();
});

test('signed-out dashboard does not fetch member submissions', async () => {
  const api = open('/dashboard', null, {});
  expect(await screen.findByText('Log in')).toBeVisible();
  expect(api.mock.calls.some(([url]) => url === '/api/my-submissions')).toBe(
    false,
  );
});

test('rejected listing form restores private contact, amenities and photos', async () => {
  open(
    '/submit-pool?edit=test-reference',
    { id: 1 },
    {
      name: 'Garden Pool',
      submitterEmail: 'original@example.org',
      features: ['Heated'],
      images: ['https://example.org/one', 'https://example.org/two'],
    },
  );
  expect(await screen.findByDisplayValue('Garden Pool')).toBeVisible();
  expect(screen.getByDisplayValue('original@example.org')).toBeVisible();
  expect(screen.getByLabelText('Heated')).toBeChecked();
  expect(screen.getByLabelText('Image URL 2')).toHaveValue(
    'https://example.org/two',
  );
  expect(screen.getByText('Resubmit for review')).toBeVisible();
});
