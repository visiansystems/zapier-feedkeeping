'use strict';

const zapier = require('zapier-platform-core');
const { nock, API, bundle } = require('./setup');
const { post, brands } = require('./fixtures');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const run = (key, input) => appTester(App.triggers[key].operation.perform, bundle(input));

describe('triggers', () => {
  it('New Published Post lists published posts with stable ids and live links', async () => {
    nock(API)
      .get('/api/v1/posts')
      .query({ status: 'published', limit: 200 })
      .reply(200, { data: [post('post_b', 'published'), post('post_a', 'published')] });
    const items = await run('new_published_post');
    expect(items.map((i) => i.id)).toEqual(['post_b', 'post_a']);
    expect(items[0].live_urls).toEqual(['https://discord.com/channels/1/42/post_b']);
    expect(items[0].failed_platforms).toEqual([]);
  });

  it('New Published Post can be limited to one brand', async () => {
    nock(API)
      .get('/api/v1/posts')
      .query(true)
      .reply(200, { data: [post('post_b', 'published', { profile: 'side' }), post('post_a', 'published')] });
    const items = await run('new_published_post', { profile: 'side' });
    expect(items.map((i) => i.id)).toEqual(['post_b']);
  });

  it('New Failed Post merges failed and partial posts, newest first, without duplicates', async () => {
    nock(API)
      .get('/api/v1/posts')
      .query({ status: 'failed', limit: 200 })
      .reply(200, { data: [post('post_f1', 'failed', { created_at: '2026-12-13T10:00:00.000Z' })] });
    nock(API)
      .get('/api/v1/posts')
      .query({ status: 'partial', limit: 200 })
      .reply(200, {
        data: [
          post('post_p2', 'partial', { created_at: '2026-12-13T12:00:00.000Z' }),
          post('post_f1', 'failed', { created_at: '2026-12-13T10:00:00.000Z' }),
        ],
      });
    const items = await run('new_failed_post');
    expect(items.map((i) => i.id)).toEqual(['post_p2', 'post_f1']);
    expect(items[1].failed_platforms).toEqual(['discord']);
    expect(items[1].errors_text).toBe('discord: Webhook was deleted.');
  });

  it('New Scheduled Post lists scheduled posts', async () => {
    nock(API)
      .get('/api/v1/posts')
      .query({ status: 'scheduled', limit: 200 })
      .reply(200, { data: [post('post_s', 'scheduled', { scheduled_at: '2027-01-15T09:00:00.000Z' })] });
    const items = await run('new_scheduled_post');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'post_s', status: 'scheduled', scheduled_at: '2027-01-15T09:00:00.000Z' });
  });

  it('the hidden brand list uses the slug as id', async () => {
    nock(API).get('/api/v1/profiles').reply(200, brands);
    const items = await run('brand_list');
    expect(items.map((b) => [b.id, b.name])).toEqual([
      ['default', 'Acme'],
      ['side', 'Side Project'],
    ]);
  });

  it('the hidden post list labels posts for the Find Post dropdown', async () => {
    nock(API).get('/api/v1/posts').query({ limit: 50 }).reply(200, { data: [post('post_x', 'failed')] });
    const items = await run('post_list');
    expect(items[0]).toMatchObject({ id: 'post_x', label: 'Post post_x (failed)' });
  });

  it("turns a 429 into a ThrottledError with the API's message", async () => {
    nock(API)
      .get('/api/v1/posts')
      .query(true)
      .reply(429, { error: { code: 'rate_limited', message: 'Slow down.' } }, { 'Retry-After': '30' });
    const err = await run('new_scheduled_post').catch((e) => e);
    expect(err.name).toBe('ThrottledError');
    expect(err.message).toContain('Slow down.');
  });

  it('every trigger sample has an id', () => {
    for (const t of Object.values(App.triggers)) expect(t.operation.sample.id).toBeTruthy();
  });
});
