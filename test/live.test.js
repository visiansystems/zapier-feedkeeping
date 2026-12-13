'use strict';

// Live tests: run against a real Feedkeeping server, only when both
// FEEDKEEPING_API_URL and FEEDKEEPING_KEY are set. They publish real posts
// to the networks connected to the key's default brand, so point them at a
// test account. Needs a Discord account on that brand (set FEEDKEEPING_TEST_PLATFORM
// to use another network) and leaves Bluesky unconnected for the failure test.
//
//   FEEDKEEPING_API_URL=http://localhost:3456/api FEEDKEEPING_KEY=fk_live_... npm run test:live
//
// FEEDKEEPING_TEST_VIDEO: path to a small .mp4 to upload (default test/clip.mp4).

const fs = require('fs');
const http = require('http');
const path = require('path');
const zapier = require('zapier-platform-core');

const { API_URL, KEY } = {
  API_URL: process.env.FEEDKEEPING_API_URL,
  KEY: process.env.FEEDKEEPING_KEY,
};
const PLATFORM = process.env.FEEDKEEPING_TEST_PLATFORM || 'discord';
const VIDEO = process.env.FEEDKEEPING_TEST_VIDEO || path.join(__dirname, 'clip.mp4');

const live = API_URL && KEY ? describe : describe.skip;

live('live API', () => {
  const App = require('../index');
  const appTester = zapier.createAppTester(App);
  const bundle = (inputData = {}, key = KEY) => ({ authData: { api_key: key }, inputData });
  const stamp = new Date().toISOString();
  let server;
  let fileBase;
  const created = {};

  beforeAll(async () => {
    // Stands in for Zapier's file hydration: a URL with no extension that
    // answers with the file, its type and its name.
    const video = fs.readFileSync(VIDEO);
    server = http.createServer((req, res) => {
      if (req.url === '/hydrate/video') {
        res.writeHead(200, {
          'Content-Type': 'video/mp4',
          'Content-Length': video.length,
          'Content-Disposition': 'attachment; filename="zap-test-clip.mp4"',
        });
        res.end(video);
      } else if (req.url === '/files/clip.mp4') {
        // Some hosts send no useful type: the extension decides.
        res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
        res.end(video);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    fileBase = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(() => new Promise((r) => server.close(r)));

  it('auth test passes and gives a connection label', async () => {
    const result = await appTester(App.authentication.test, bundle());
    expect(typeof result.label).toBe('string');
    expect(result.label.length).toBeGreaterThan(0);
  });

  it('auth test fails with the API message for a bad key', async () => {
    await expect(appTester(App.authentication.test, bundle({}, 'fk_live_not_a_real_key'))).rejects.toThrow(
      /Missing or invalid API key/,
    );
  });

  it('lists brands for the dropdown', async () => {
    const brands = await appTester(App.triggers.brand_list.operation.perform, bundle());
    expect(brands.length).toBeGreaterThan(0);
    expect(brands[0].id).toBe(brands[0].slug);
  });

  it('publishes a text post and waits for the result', async () => {
    const post = await appTester(
      App.creates.create_post.operation.perform,
      bundle({ platforms: [PLATFORM], caption: `Zapier live test, text (${stamp})`, wait_for_results: 'true' }),
    );
    expect(post.id).toMatch(/^post_/);
    expect(post.status).toBe('published');
    expect(post.results[PLATFORM].ok).toBe(true);
    expect(post.live_urls.length).toBe(1);
    created.text = post.id;
  });

  it('uploads a video from a hydrated file URL as video/mp4', async () => {
    const post = await appTester(
      App.creates.create_post.operation.perform,
      bundle({
        platforms: [PLATFORM],
        caption: `Zapier live test, video (${stamp})`,
        media: [`${fileBase}/hydrate/video`],
        wait_for_results: 'true',
      }),
    );
    expect(post.status).toBe('published');
    expect(post.media).toEqual([{ name: 'zap-test-clip.mp4', type: 'video/mp4', size: fs.statSync(VIDEO).size }]);
    created.video = post.id;
  });

  it('uses the file extension when the host sends application/octet-stream (async)', async () => {
    const post = await appTester(
      App.creates.create_post.operation.perform,
      bundle({ platforms: [PLATFORM], media: `${fileBase}/files/clip.mp4` }),
    );
    expect(['queued', 'publishing', 'published']).toContain(post.status);
    expect(post.media[0]).toMatchObject({ name: 'clip.mp4', type: 'video/mp4' });
    created.async = post.id;
  });

  it('a post to an unconnected network fails and shows in New Failed Post', async () => {
    const post = await appTester(
      App.creates.create_post.operation.perform,
      bundle({ platforms: ['bluesky'], caption: `Zapier live test, failure (${stamp})`, wait_for_results: 'true' }),
    );
    expect(post.status).toBe('failed');
    expect(post.failed_platforms).toEqual(['bluesky']);
    const items = await appTester(App.triggers.new_failed_post.operation.perform, bundle());
    expect(items.map((i) => i.id)).toContain(post.id);
  });

  it('New Published Post returns the posts with stable ids', async () => {
    const first = await appTester(App.triggers.new_published_post.operation.perform, bundle());
    const second = await appTester(App.triggers.new_published_post.operation.perform, bundle());
    const ids = first.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([created.text, created.video]));
    expect(second.map((i) => i.id)).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('schedules a post, sees it in New Scheduled Post, and cancels it', async () => {
    const when = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    const post = await appTester(
      App.creates.create_post.operation.perform,
      bundle({ platforms: [PLATFORM], caption: `Zapier live test, scheduled (${stamp})`, scheduled_at: when }),
    );
    expect(post.status).toBe('scheduled');
    const items = await appTester(App.triggers.new_scheduled_post.operation.perform, bundle());
    expect(items.map((i) => i.id)).toContain(post.id);

    const cancelled = await appTester(App.creates.cancel_post.operation.perform, bundle({ id: post.id }));
    expect(cancelled).toEqual({ id: post.id, status: 'cancelled' });
    await expect(appTester(App.creates.cancel_post.operation.perform, bundle({ id: post.id }))).rejects.toThrow(
      'Only scheduled posts can be cancelled.',
    );
  });

  it('Find Post finds a post, and returns nothing for an unknown id', async () => {
    const found = await appTester(App.searches.find_post.operation.perform, bundle({ id: created.text }));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ id: created.text, status: 'published' });
    const none = await appTester(App.searches.find_post.operation.perform, bundle({ id: 'post_does_not_exist' }));
    expect(none).toEqual([]);
  });

  it('shows the API error for an unknown network', async () => {
    await expect(
      appTester(App.creates.create_post.operation.perform, bundle({ platforms: ['myspace'], caption: 'x' })),
    ).rejects.toThrow('Not a publishing platform: myspace');
  });

  it('creates a brand, and reports a taken slug', async () => {
    const slug = `zap-test-${Date.now().toString(36)}`;
    const brand = await appTester(App.creates.create_brand.operation.perform, bundle({ slug, name: 'Zap Test Two' }));
    expect(brand).toEqual({ id: slug, slug, name: 'Zap Test Two', accounts: [] });
    await expect(appTester(App.creates.create_brand.operation.perform, bundle({ slug }))).rejects.toThrow(
      /slug exists/,
    );
  });
});
