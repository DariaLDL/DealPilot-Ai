import test from 'node:test';
import assert from 'node:assert/strict';

test('risk checklist is saved per opportunity and isolated by anonymous workspace', async () => {
  let cookie = '';
  async function request(path: string, method = 'GET', body?: unknown) {
    const response = await fetch(`http://localhost:80/api/dealpilot/${path}`, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!cookie) {
      const issued = response.headers.getSetCookie();
      if (issued.length) cookie = issued.map((value) => value.split(';')[0]).join('; ');
    }
    return response;
  }

  const first = await request('opportunities/dp-003/risk-checklist');
  assert.equal(first.status, 200);
  assert.deepEqual((await first.json()).checkedItemIds, []);

  const savedFirst = await request('opportunities/dp-003/risk-checklist', 'PUT', {
    checkedItemIds: ['source-status', 'documents'],
  });
  assert.equal(savedFirst.status, 200);
  assert.ok((await savedFirst.json()).updatedAt);

  const savedSecond = await request('opportunities/dp-004/risk-checklist', 'PUT', {
    checkedItemIds: ['economics'],
  });
  assert.equal(savedSecond.status, 200);

  const reloadedFirst = await request('opportunities/dp-003/risk-checklist');
  assert.equal(reloadedFirst.status, 200);
  assert.deepEqual((await reloadedFirst.json()).checkedItemIds, ['source-status', 'documents']);
  const reloadedSecond = await request('opportunities/dp-004/risk-checklist');
  assert.deepEqual((await reloadedSecond.json()).checkedItemIds, ['economics']);

  const invalid = await request('opportunities/dp-003/risk-checklist', 'PUT', {
    checkedItemIds: ['unknown-item'],
  });
  assert.equal(invalid.status, 400);

  const otherWorkspace = await fetch('http://localhost:80/api/dealpilot/opportunities/dp-003/risk-checklist');
  assert.equal(otherWorkspace.status, 200);
  assert.deepEqual((await otherWorkspace.json()).checkedItemIds, []);
});
