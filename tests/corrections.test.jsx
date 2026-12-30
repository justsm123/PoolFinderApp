import { afterEach, expect, rs, test } from '@rstest/core';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';

afterEach(() => {
  cleanup();
  localStorage.clear();
  rs.restoreAllMocks();
});

function openPage(path) {
  rs.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const request = rs
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        url === '/api/contact' ? { ticket: 24 } : { user: null },
    }));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return request;
}

test('the shared footer links to a general listing correction', async () => {
  openPage('/register');
  expect(screen.getByRole('contentinfo')).toHaveTextContent(
    'Proudly built as a student-led initiative. While we strive for accuracy, some information may be incomplete or outdated. Found an error? Use our correction tools to help us improve.',
  );
  fireEvent.click(screen.getByRole('link', { name: 'correction tools' }));
  expect(await screen.findByLabelText('Inquiry category')).toHaveValue(
    'listing',
  );
  expect(screen.getByLabelText(/Related pool/)).toHaveValue('');
});

test('reporting a pool preserves favorites and sends an editable correction', async () => {
  const request = openPage('/pool/atl-ct');
  const save = await screen.findByRole('button', { name: 'Save to favorites' });
  fireEvent.click(save);
  expect(save).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('link', { name: 'Report an issue' }));
  expect(await screen.findByLabelText('Inquiry category')).toHaveValue(
    'listing',
  );
  expect(screen.getByLabelText(/Related pool/).value).toContain('/pool/atl-ct');
  expect(screen.getByLabelText('Subject').value).toContain('Martin');
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'demo@example.org' },
  });
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Updated hours' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByRole('status')).toHaveTextContent('24');
  const [, options] = request.mock.calls.find(
    ([url]) => url === '/api/contact',
  );
  expect(JSON.parse(options.body)).toMatchObject({
    category: 'listing',
    message: 'Updated hours',
    related: expect.stringContaining('/pool/atl-ct'),
  });
});

test('See on map keeps the selected pool and offers a way back without loading tiles', async () => {
  openPage('/pool/atl-ct');
  fireEvent.click(await screen.findByRole('link', { name: /see on map/i }));
  expect(await screen.findByRole('button', { name: 'Load map' })).toBeVisible();
  expect(screen.getByRole('contentinfo')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /view full details/i }));
  expect(
    await screen.findByRole('heading', { level: 1, name: /Martin Natatorium/ }),
  ).toBeVisible();
});

test('consenting to a pool map displays one matching marker and address', async () => {
  const { getPoolById } = await import('../src/data/pools');
  const pool = getPoolById('atl-ct');
  const { default: L } = await import('leaflet');
  const center = rs.spyOn(L.Map.prototype, 'setView');
  openPage('/map?pool=atl-ct');
  fireEvent.click(await screen.findByRole('button', { name: 'Load map' }));
  const marker = await screen.findByTitle(pool.name);
  expect(center).toHaveBeenCalledWith([pool.lat, pool.lng], 15);
  expect(marker).toHaveClass('selected-pool-marker');
  expect(document.querySelectorAll('.leaflet-marker-icon')).toHaveLength(1);
  expect(document.querySelector('.map-selection')).toHaveTextContent(
    pool.address,
  );
  fireEvent.click(marker);
  expect(document.querySelector('.leaflet-popup-content')).toHaveTextContent(
    pool.address,
  );
});

test('missing pool IDs never substitute an unrelated marker', async () => {
  openPage('/map?pool=missing');
  expect(await screen.findByText('No markers available.')).toBeVisible();
  expect(screen.queryByText('Load map')).toBeNull();
});
