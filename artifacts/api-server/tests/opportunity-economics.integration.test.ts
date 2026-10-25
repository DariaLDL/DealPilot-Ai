import test from 'node:test';
import assert from 'node:assert/strict';

test('per-opportunity economics persist across reads and stay isolated by workspace', async () => {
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

  const demoId = 'dp-003';
  const importedId = 'csv-123e4567-e89b-42d3-a456-426614174000';
  const demoInput = {
    initialPrice: 1_000_000,
    plannedDiscountPercent: 12.5,
    productCost: 550_000,
    logistics: 25_000,
    installation: 15_000,
    bankGuarantee: 8_000,
    otherCosts: 2_000,
  };
  const importedInput = {
    initialPrice: 500_000,
    plannedDiscountPercent: 5,
    productCost: 250_000,
    logistics: null,
    installation: null,
    bankGuarantee: null,
    otherCosts: null,
  };

  for (const [id, input] of [[demoId, demoInput], [importedId, importedInput]] as const) {
    const savedResponse = await request(`opportunities/${id}/economics`, 'PUT', input);
    assert.equal(savedResponse.status, 200);
    const saved = await savedResponse.json();
    assert.deepEqual(Object.fromEntries(Object.keys(input).map((key) => [key, saved[key]])), input);
    assert.equal(saved.opportunityId, id);
    assert.ok(saved.updatedAt);
  }

  const reloadedResponse = await request('opportunities/economics');
  assert.equal(reloadedResponse.status, 200);
  const rows = (await reloadedResponse.json()).economics;
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.find((row: any) => row.opportunityId === demoId), {
    opportunityId: demoId, ...demoInput, updatedAt: rows.find((row: any) => row.opportunityId === demoId).updatedAt,
  });
  assert.deepEqual(rows.find((row: any) => row.opportunityId === importedId), {
    opportunityId: importedId, ...importedInput, updatedAt: rows.find((row: any) => row.opportunityId === importedId).updatedAt,
  });

  const invalid = await request(`opportunities/${demoId}/economics`, 'PUT', { ...demoInput, plannedDiscountPercent: 150 });
  assert.equal(invalid.status, 400);
  const afterInvalid = await (await request('opportunities/economics')).json();
  assert.deepEqual(afterInvalid.economics, rows);

  const otherWorkspace = await fetch('http://localhost:80/api/dealpilot/opportunities/economics');
  assert.equal(otherWorkspace.status, 200);
  assert.deepEqual((await otherWorkspace.json()).economics, []);
});
