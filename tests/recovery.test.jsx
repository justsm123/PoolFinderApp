import { afterEach, expect, rs, test } from '@rstest/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

afterEach(() => {
  cleanup();
  rs.restoreAllMocks();
  sessionStorage.clear();
});

function open(path, submit) {
  rs.spyOn(window, 'scrollTo').mockImplementation(() => {});
  rs.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    if (url === '/api/visits') {
      expect(options.body).not.toContain('secret');
      return { status: 204 };
    }
    return submit(url, JSON.parse(options.body));
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

test('requesting a link handles unavailable mail and retry', async () => {
  const submit = rs
    .fn()
    .mockResolvedValueOnce({
      status: 503,
      json: async () => ({ error: 'Mail unavailable' }),
    })
    .mockResolvedValueOnce({ status: 204 });
  open('/account', submit);
  fireEvent.click(screen.getByText('Forgot password?'));
  const button = await screen.findByText('Send reset link');
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'qa@example.invalid' },
  });
  fireEvent.click(button);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Mail unavailable',
  );
  fireEvent.click(button);
  expect(await screen.findByRole('status')).toHaveTextContent(
    'check your email',
  );
  expect(submit).toHaveBeenCalledWith('/api/forgot-password', {
    email: 'qa@example.invalid',
  });
});

test('recovery validates confirmation and returns to login without the token', async () => {
  const submit = rs.fn().mockResolvedValue({ status: 204 });
  open('/reset-password#token=secret', submit);
  const password = 'example password';
  fireEvent.change(screen.getByLabelText(/^New password/), {
    target: { value: password },
  });
  const confirm = screen.getByLabelText('Confirm new password');
  fireEvent.change(confirm, { target: { value: 'different password' } });
  fireEvent.click(screen.getByText('Update password'));
  expect(screen.getByRole('alert')).toHaveTextContent('do not match');
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(confirm, { target: { value: password } });
  fireEvent.click(screen.getByText('Update password'));
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Password updated',
  );
  expect(screen.getByText('Welcome back')).toBeVisible();
  expect(submit).toHaveBeenCalledWith('/api/reset-password', {
    token: 'secret',
    password,
  });
});
