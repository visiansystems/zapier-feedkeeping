'use strict';

// Shared set-up for the mocked tests: no real network, default API URL.
const nock = require('nock');

delete process.env.FEEDKEEPING_API_URL;

const API = 'https://feedkeeping.com';
const KEY = 'fk_live_testKey1234567890abcdef';
const bundle = (inputData = {}) => ({ authData: { api_key: KEY }, inputData });

// Jest gives each test file a fresh copy of nock, but Node's http module is
// shared by the files run in the same worker: activate this copy, and undo
// its patches when the file is done.
beforeAll(() => {
  if (!nock.isActive()) nock.activate();
  nock.disableNetConnect();
});
afterEach(() => {
  const pending = nock.pendingMocks();
  nock.cleanAll();
  if (pending.length) throw new Error(`Unused mocks: ${pending.join(', ')}`);
});
afterAll(() => {
  nock.enableNetConnect();
  nock.restore();
});

module.exports = { nock, API, KEY, bundle };
