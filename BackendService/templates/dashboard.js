const $ = (selector) => document.querySelector(selector);
const editor = $('#editor');
const form = $('#pool');
const decision = $('#decision');
const dialog = $('#confirm');
const notice = $('#notice');
const channel =
  'BroadcastChannel' in window ? new BroadcastChannel('pool-directory') : null;
const size = 20;
let filter = 'all';
let page = 1;
let loadId = 0;
let searchTimer, toastTimer, editing, selected, action;

function node(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function button(label, fn, className) {
  const control = node('button', label, className);
  control.type = 'button';
  control.addEventListener('click', fn);
  return control;
}

async function request(path, method = 'GET', data, version) {
  const headers = { Accept: 'application/json' };
  if (data) headers['Content-Type'] = 'application/json';
  if (version) headers['If-Match'] = '"' + version + '"';
  const response = await fetch('/api/' + path, {
    method,
    headers,
    body: data && JSON.stringify(data),
  });
  if (response.status === 401 || response.status === 403) {
    location.replace('/account');
    throw new Error('Sign in again to continue.');
  }
  if (response.status === 204) return;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Object.assign(
      new Error(
        result?.error || 'Could not complete the request. Please try again.',
      ),
      { fields: result?.fields },
    );
  }
  return result;
}

function toast(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => {
    $('#toast').hidden = true;
  }, 4000);
}

function poolTable(items) {
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const title of ['Pool name', 'Location', 'Type', 'Status', 'Actions']) {
    header.append(node('th', title));
  }
  const rows = table.createTBody();
  for (const item of items) {
    const row = rows.insertRow();
    const name = row.insertCell();
    if (item.status === 'pending') {
      name.append(button(item.name, () => edit(item), 'review-link'));
      row.onclick = (event) => {
        if (!event.target.closest('button')) edit(item);
      };
      row.className = 'review-row';
    } else name.textContent = item.name;
    row.insertCell().textContent = item.address;
    row.insertCell().textContent = item.type;
    row
      .insertCell()
      .append(
        node(
          'span',
          { approved: 'Live', pending: 'Pending', rejected: 'Rejected' }[
            item.status
          ],
          item.status,
        ),
      );
    const group = node('div', '', 'group');
    if (item.status !== 'approved')
      group.append(
        button(
          item.submitted_at ? 'Approve & Publish' : 'Approve',
          () => decide(item, 'Approve'),
          'primary',
        ),
      );
    if (item.status !== 'rejected')
      group.append(
        button(item.submitted_at ? 'Request changes' : 'Reject', () =>
          decide(item, 'Reject'),
        ),
      );
    group.append(
      button('Edit', () => edit(item)),
      button('Delete', () => decide(item, 'Delete'), 'remove'),
    );
    row.insertCell().append(group);
  }
  return table;
}

function reports(items) {
  const list = document.createDocumentFragment();
  for (const item of items) {
    const article = document.createElement('article');
    const done = item.status === 'resolved';
    const change = button(done ? 'Reopen' : 'Resolve', async () => {
      change.disabled = true;
      try {
        await request('admin/reports/' + item.id, 'PATCH', {
          status: done ? 'new' : 'resolved',
        });
        toast(done ? 'Report reopened.' : 'Report resolved.');
        load();
      } catch (err) {
        change.disabled = false;
        toast(err.message);
      }
    });
    article.append(
      node('span', done ? 'Resolved' : 'New', done ? 'resolved' : 'new'),
      node('h3', '#' + item.id + ' · ' + (item.subject || item.category)),
      node(
        'p',
        [item.name, item.email, item.related, item.created_at]
          .filter(Boolean)
          .join(' · '),
      ),
      node('p', item.message),
      change,
    );
    list.append(article);
  }
  return list;
}

function showCounts(counts) {
  for (const key of Object.keys(counts))
    $('#count-' + key).textContent = counts[key].toLocaleString();
  $('#pendingBadge').textContent = '(' + counts.pending + ')';
}
async function refreshCounts() {
  if (document.hidden) return;
  const id = loadId;
  try {
    const { counts } = await request('admin/pools/counts');
    if (id !== loadId) return;
    const changed =
      $('#pendingBadge').textContent !== '(' + counts.pending + ')';
    showCounts(counts);
    if (
      changed &&
      !editor.open &&
      !dialog.open &&
      (filter === 'pending' || filter === 'all')
    )
      load();
  } catch {
    $('#pendingBadge').textContent = '(…)';
  }
}
setInterval(refreshCounts, 10000);
window.addEventListener('focus', refreshCounts);
document.addEventListener('visibilitychange', refreshCounts);
if ('BroadcastChannel' in window) {
  const reviews = new BroadcastChannel('pool-review');
  reviews.onmessage = refreshCounts;
}

async function load() {
  const id = ++loadId;
  const inbox = filter === 'reports';
  $('#filters').hidden = inbox;
  $('#content').replaceChildren();
  $('#range').textContent = '';
  $('#next').disabled = $('#prev').disabled = true;
  notice.hidden = false;
  notice.textContent = inbox ? 'Loading reports…' : 'Loading listings…';
  const params = new URLSearchParams({ page, limit: size });
  if (!inbox) {
    params.set('status', filter);
    params.set('q', $('#search').value);
    params.set('sort', $('#sort').value);
  }
  try {
    const result = await request(
      (inbox ? 'admin/reports?' : 'admin/pools?') + params,
    );
    if (id !== loadId) return;
    const { items, counts, total } = result;
    if (counts) showCounts(counts);
    if (!items.length && page > 1) {
      page = Math.max(1, Math.ceil(total / size));
      return load();
    }
    if (!items.length) {
      notice.textContent = inbox
        ? 'No reports yet.'
        : 'No pools match this view.';
      return;
    }
    notice.hidden = true;
    $('#content').append(inbox ? reports(items) : poolTable(items));
    const start = (page - 1) * size;
    $('#range').textContent =
      start +
      1 +
      '–' +
      (start + items.length) +
      ' of ' +
      total.toLocaleString();
    $('#next').disabled = start + items.length >= total;
    $('#prev').disabled = page === 1;
  } catch (err) {
    if (id !== loadId) return;
    notice.textContent = err.message + ' ';
    notice.append(button('Retry', load));
  }
}

function view(key) {
  filter = key;
  page = 1;
  document
    .querySelectorAll('nav button')
    .forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.filter === key)),
    );
  load();
}

function clearErrors() {
  form.querySelectorAll('.invalid').forEach((el) => el.remove());
  for (const el of form.querySelectorAll('[aria-invalid]')) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  }
  form.querySelector('[role=alert]').textContent = '';
}

function showErrors(fields) {
  for (const [name, message] of Object.entries(fields)) {
    const input = form.querySelector('[name="' + name + '"]');
    if (!input) continue;
    const error = node('span', message, 'invalid');
    error.id = 'error-' + name;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', error.id);
    input.closest('label').append(error);
  }
  form.querySelector('[aria-invalid]')?.focus();
}

function edit(item) {
  editing = item;
  form.reset();
  clearErrors();
  const submitted = !!item?.submitted_at;
  $('#title').textContent = submitted
    ? 'Review submission'
    : item
      ? 'Edit pool'
      : 'Add pool';
  $('#contactFields').hidden = $('#contactFields').disabled = !submitted;
  $('#publish').hidden = $('#requestChanges').hidden = !submitted;
  $('#reasonLabel').textContent = submitted
    ? 'Feedback for the submitter *'
    : 'Internal rejection reason';
  $('#submitted').textContent = submitted
    ? item.id +
      ' · ' +
      new Date(item.submitted_at).toLocaleString() +
      ' · ' +
      (item.submitted_by ? 'Member' : 'Guest')
    : '';
  for (const key of ['lat', 'lng']) form.elements[key].required = !submitted;
  for (const key of ['description', 'hours', 'pricing', 'zip'])
    form.elements[key].required = submitted;
  $('#previews').replaceChildren();
  const images = item?.images ?? (item?.imageUrl ? [item.imageUrl] : []);
  for (const url of images) {
    const img = document.createElement('img');
    img.referrerPolicy = 'no-referrer';
    img.alt = 'Submitted pool photo';
    img.src = url;
    $('#previews').append(img);
  }
  if (item) {
    const fields = {
      ...item,
      street: item.street ?? item.address.split(',')[0],
      hours:
        typeof item.hours === 'string'
          ? item.hours
          : Object.entries(item.hours || {})
              .map(([day, hours]) => day + ' ' + hours)
              .join('\n'),
      pricing:
        typeof item.pricing === 'string'
          ? item.pricing
          : item.price != null
            ? item.priceDisplay
            : '',
      website:
        item.website && !item.website.includes('://')
          ? 'https://' + item.website
          : item.website,
    };
    images.forEach((url, i) => {
      fields[i ? 'photo' + (i + 1) : 'imageUrl'] = url;
    });
    const amenities = new Set([
      ...(item.amenities || []),
      ...(item.activities || []),
      ...(item.features || []),
    ]);
    if (amenities.has('Wheelchair Access')) amenities.add('Accessibility');
    for (const field of form.elements) {
      if (!field.name) continue;
      if (field.type === 'checkbox') field.checked = amenities.has(field.value);
      else field.value = fields[field.name] ?? '';
    }
  }
  $('#reasonBox').hidden = form.elements.status.value !== 'rejected';
  $('#saveListing').textContent =
    editing?.submitted_at && !$('#reasonBox').hidden
      ? 'Send feedback'
      : 'Save listing';
  editor.showModal();
  editor.scrollTop = 0;
  form.elements.namedItem('name').focus();
}

function decide(item, verb) {
  selected = item;
  action = verb;
  $('#question').textContent = verb + ' pool?';
  $('#message').textContent =
    verb === 'Delete'
      ? 'Are you sure you want to delete ' +
        item.name +
        '? This cannot be undone.'
      : verb === 'Approve'
        ? 'Publish ' + item.name + ' in public search?'
        : 'Hide ' + item.name + ' from public search?';
  $('#feedback').hidden = verb !== 'Reject';
  $('#feedbackLabel').textContent = item.submitted_at
    ? 'Feedback for the submitter *'
    : 'Internal reason (optional)';
  decision.elements.reason.required = !!item.submitted_at && verb === 'Reject';
  decision.reset();
  decision.querySelector('[role=alert]').textContent = '';
  $('#commit').className = verb === 'Approve' ? 'primary' : 'danger';
  $('#commit').textContent =
    item.submitted_at && verb === 'Approve' ? 'Approve & Publish' : verb;
  dialog.showModal();
}

async function save(target, path, method, data, item, message) {
  const modal = target.closest('dialog');
  const controls = target.querySelectorAll('button');
  controls.forEach((b) => (b.disabled = true));
  target.setAttribute('aria-busy', 'true');
  const alert = target.querySelector('[role=alert]');
  alert.textContent = 'Saving…';
  try {
    await request(path, method, data, item?.updated_at);
    modal.close();
    channel?.postMessage('refresh');
    toast(message);
    if (method === 'POST') {
      $('#search').value = '';
      $('#sort').value = 'newest';
      view('all');
    } else load();
  } catch (err) {
    alert.textContent = err.message;
    if (err.fields) showErrors(err.fields);
  } finally {
    controls.forEach((b) => (b.disabled = false));
    target.removeAttribute('aria-busy');
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearErrors();
  const fields = {};
  for (const input of form.elements) {
    if (!input.name || input.matches(':disabled')) continue;
    if (!input.validity.valid) fields[input.name] = input.validationMessage;
    else if (input.required && !input.value.trim())
      fields[input.name] = 'This field is required.';
    else if (
      input.type === 'url' &&
      input.value &&
      !input.value.startsWith('https://')
    )
      fields[input.name] = 'Enter an HTTPS URL.';
  }
  if (
    editing?.submitted_at &&
    form.elements.status.value === 'rejected' &&
    !form.elements.reason.value.trim()
  )
    fields.reason = 'Explain what needs to change.';
  if (Object.keys(fields).length) return showErrors(fields);
  const values = new FormData(form);
  const data = Object.fromEntries(values);
  data.amenities = values.getAll('amenities');
  data.images = [
    data.imageUrl,
    data.photo2,
    data.photo3,
    data.photo4,
    data.photo5,
  ].filter(Boolean);
  for (const key of ['lat', 'lng'])
    data[key] = data[key] === '' ? null : Number(data[key]);
  save(
    form,
    editing ? 'admin/pools/' + editing.id : 'admin/pools',
    editing ? 'PUT' : 'POST',
    data,
    editing,
    editing?.submitted_at && data.status === 'approved'
      ? 'Pool published.'
      : editing?.submitted_at && data.status === 'rejected'
        ? 'Changes requested.'
        : editing
          ? 'Listing updated.'
          : 'Listing created.',
  );
});

decision.addEventListener('submit', (event) => {
  event.preventDefault();
  if (action === 'Delete')
    return save(
      decision,
      'pools/' + selected.id,
      'DELETE',
      null,
      selected,
      'Listing deleted.',
    );
  const data = {
    status: action === 'Approve' ? 'approved' : 'rejected',
    reason: decision.elements.reason.value,
  };
  save(
    decision,
    'admin/pools/' +
      selected.id +
      (action === 'Approve' ? '/approve' : '/reject'),
    'PATCH',
    data,
    selected,
    action === 'Approve' ? 'Pool published.' : 'Listing rejected.',
  );
});

document
  .querySelectorAll('[data-filter]')
  .forEach((b) => (b.onclick = () => view(b.dataset.filter)));
document
  .querySelectorAll('[data-close]')
  .forEach((b) => (b.onclick = () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(
  (d) =>
    (d.oncancel = (e) => {
      if (d.querySelector('[aria-busy]')) e.preventDefault();
    }),
);
form.elements.status.onchange = () => {
  $('#reasonBox').hidden = form.elements.status.value !== 'rejected';
  $('#saveListing').textContent =
    editing?.submitted_at && !$('#reasonBox').hidden
      ? 'Send feedback'
      : 'Save listing';
};
$('#publish').onclick = () => {
  form.elements.status.value = 'approved';
  form.elements.status.onchange();
  form.requestSubmit();
};
$('#requestChanges').onclick = () => {
  form.elements.status.value = 'rejected';
  form.elements.status.onchange();
  form.elements.reason.focus();
  if (form.elements.reason.value.trim()) form.requestSubmit();
};
$('#add').onclick = () => edit(null);
$('#prev').onclick = () => {
  page--;
  load();
};
$('#next').onclick = () => {
  page++;
  load();
};
$('#search').oninput = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => view(filter), 220);
};
$('#sort').onchange = () => view(filter);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
load();
