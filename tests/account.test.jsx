import { afterEach, expect, rs, test } from '@rstest/core';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

afterEach(() => {
  cleanup();
  rs.restoreAllMocks();
});

function openGuest(path) {
  rs.spyOn(window, 'scrollTo').mockImplementation(() => {});
  rs.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
    url === '/api/member/profile'
      ? { ok: true, json: async () => ({ user: null }) }
      : { status: 204 },
  );
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

for (const path of ['/', '/search', '/my-oasis']) {
  test(`guest access and login on ${path}`, async () => {
    openGuest(path);
    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(
      document.querySelector('input[type=password],nav a[href^="/admin"]'),
    ).toBeNull();
    if (path === '/search')
      expect(
        screen.getByPlaceholderText('Filter by pool name...'),
      ).toBeVisible();
    if (path === '/my-oasis')
      expect(screen.getByRole('heading', { name: /My Oasis/i })).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: 'Login' }));
    expect(
      await screen.findByRole('heading', { name: 'Log in' }),
    ).toBeVisible();
    expect(screen.queryByText(/admin/i)).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: /Sign up/ }));
    expect(
      screen.getByRole('heading', { name: 'Create your account' }),
    ).toBeVisible();
  });
}

test('reset links send the token only to recovery, never to analytics', async () => {
  openGuest('/reset-password#secret');
  const request = globalThis.fetch;
  request.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  fireEvent.change(screen.getByLabelText(/New password/), {
    target: { value: 'a long password' },
  });
  fireEvent.click(screen.getByText('Reset password'));
  expect(await screen.findByText(/Password changed/)).toBeVisible();
  expect(
    request.mock.calls.find(([url]) => url === '/api/visits')[1].body,
  ).toBe(JSON.stringify({ page: '/reset-password' }));
  expect(
    JSON.parse(
      request.mock.calls.find(
        ([url]) => url === '/api/member/reset-password',
      )[1].body,
    ).token,
  ).toBe('secret');
});
