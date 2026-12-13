'use strict';

const zapier = require('zapier-platform-core');
const { nock, API, KEY, bundle } = require('./setup');
const { brands } = require('./fixtures');
const App = require('../index');

const appTester = zapier.createAppTester(App);

describe('authentication', () => {
  it('tests the key with GET /v1/profiles and labels the connection with the first brand', async () => {
    nock(API, { reqheaders: { authorization: `Bearer ${KEY}` } })
      .get('/api/v1/profiles')
      .reply(200, brands);
    const result = await appTester(App.authentication.test, bundle());
    expect(result.label).toBe('Acme (+1 more)');
    expect(result.brands_count).toBe(2);
  });

  it('falls back to the key prefix when there are no brands', async () => {
    nock(API).get('/api/v1/profiles').reply(200, { data: [] });
    const result = await appTester(App.authentication.test, bundle());
    expect(result.label).toBe(`Key ${KEY.slice(0, 12)}…`);
    expect(result.label).not.toContain(KEY.slice(12));
  });

  it("surfaces the API's message for a bad key", async () => {
    nock(API)
      .get('/api/v1/profiles')
      .reply(401, { error: { code: 'unauthorized', message: 'Missing or invalid API key.' } });
    await expect(appTester(App.authentication.test, bundle())).rejects.toThrow(/Missing or invalid API key/);
  });

  it('uses the label template from the test result', () => {
    expect(App.authentication.connectionLabel).toBe('{{label}}');
    expect(App.authentication.fields[0].key).toBe('api_key');
  });
});
