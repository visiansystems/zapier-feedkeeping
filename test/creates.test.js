'use strict';

const zapier = require('zapier-platform-core');
const { nock, API, KEY, bundle } = require('./setup');
const { post } = require('./fixtures');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const createPost = (input) => appTester(App.creates.create_post.operation.perform, bundle(input));
const FILES = 'https://files.example.com';

describe('Create Post', () => {
  it('sends a text post as JSON and returns at once by default (?async=1)', async () => {
    let sent;
    nock(API, { reqheaders: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' } })
      .post('/api/v1/posts', (b) => (sent = b))
      .query({ async: '1' })
      .reply(201, post('post_1', 'queued', { results: {} }));
    const result = await createPost({
      profile: 'default',
      platforms: ['discord', 'x'],
      caption: 'Hello',
      title: '',
      scheduled_at: '',
      draft: 'false',
      require_approval: 'false',
      options: '{"x": {"reply_settings": "following"}}',
    });
    expect(sent).toEqual({
      profile: 'default',
      platforms: ['discord', 'x'],
      caption: 'Hello',
      options: { x: { reply_settings: 'following' } },
    });
    expect(result).toMatchObject({ id: 'post_1', status: 'queued', live_urls: [] });
  });

  it('waits for the networks when Wait for Results is yes, and passes schedule, draft and approval', async () => {
    let sent;
    nock(API)
      .post('/api/v1/posts', (b) => (sent = b))
      .reply(201, post('post_2', 'published'));
    const result = await createPost({
      platforms: 'discord',
      caption: 'Hi',
      scheduled_at: '2027-01-15T09:00:00Z',
      draft: true,
      require_approval: 'true',
      wait_for_results: 'true',
    });
    expect(sent).toEqual({
      platforms: ['discord'],
      caption: 'Hi',
      scheduled_at: '2027-01-15T09:00:00Z',
      draft: true,
      require_approval: true,
    });
    expect(result.live_urls).toEqual(['https://discord.com/channels/1/42/post_2']);
  });

  it('returns the approval when the post is held (202)', async () => {
    nock(API)
      .post('/api/v1/posts')
      .query(true)
      .reply(202, {
        approval_id: 'apr_bc05f4763f814e488409',
        status: 'pending_approval',
        message: 'Waiting for approval before it goes out.',
      });
    const result = await createPost({ platforms: ['discord'], caption: 'Hi', require_approval: 'true' });
    expect(result).toEqual({
      id: 'apr_bc05f4763f814e488409',
      approval_id: 'apr_bc05f4763f814e488409',
      status: 'pending_approval',
      message: 'Waiting for approval before it goes out.',
      held: true,
    });
  });

  it("surfaces the API's error for an unknown network", async () => {
    nock(API)
      .post('/api/v1/posts')
      .query(true)
      .reply(400, { error: { code: 'unknown_platform', message: 'Not a publishing platform: myspace' } });
    await expect(createPost({ platforms: ['myspace'], caption: 'x' })).rejects.toThrow(
      'Not a publishing platform: myspace',
    );
  });

  it('rejects Network Options that are not a JSON object, before calling the API', async () => {
    await expect(createPost({ platforms: ['x'], caption: 'x', options: '{oops' })).rejects.toThrow(
      /Network Options must be a JSON object/,
    );
  });

  it('downloads files and uploads them as multipart with their MIME type, without leaking the key', async () => {
    const video = Buffer.from('fake mp4 bytes');
    nock(FILES, { badheaders: ['authorization'] })
      .get('/hydrate/abc')
      .reply(200, video, { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="launch.mp4"' });
    nock(FILES, { badheaders: ['authorization'] })
      .get('/img/photo.png')
      .reply(200, Buffer.from('png'), { 'Content-Type': 'application/octet-stream' });
    let body;
    let contentType;
    nock(API, { reqheaders: { authorization: `Bearer ${KEY}` } })
      .post('/api/v1/posts', (b) => {
        body = b;
        return true;
      })
      .query({ async: '1' })
      .reply(function reply() {
        contentType = this.req.headers['content-type'];
        return [201, post('post_3', 'queued', { media: [{ name: 'launch.mp4', type: 'video/mp4', size: video.length }] })];
      });
    const result = await createPost({
      platforms: ['tiktok', 'youtube'],
      caption: 'Launch',
      title: 'Launch video',
      media: [`${FILES}/hydrate/abc`, `${FILES}/img/photo.png`],
      options: { youtube: { privacy_status: 'unlisted' } },
      draft: 'false',
    });
    expect(contentType).toMatch(/^multipart\/form-data; ?boundary=/);
    const text = Buffer.isBuffer(body) ? body.toString('latin1') : String(body);
    expect(text).toContain('name="platforms[]"\r\n\r\ntiktok');
    expect(text).toContain('name="platforms[]"\r\n\r\nyoutube');
    expect(text).toContain('name="caption"\r\n\r\nLaunch');
    expect(text).toContain('name="title"\r\n\r\nLaunch video');
    expect(text).toContain('name="options"\r\n\r\n{"youtube":{"privacy_status":"unlisted"}}');
    expect(text).not.toContain('name="draft"');
    expect(text).toContain('name="media[]"; filename="launch.mp4"\r\nContent-Type: video/mp4\r\n\r\nfake mp4 bytes');
    expect(text).toContain('name="media[]"; filename="photo.png"\r\nContent-Type: image/png\r\n\r\npng');
    expect(result.media[0].type).toBe('video/mp4');
  });

  it('sends video/mp4 (not application/mp4) for an .mp4 served without a type', async () => {
    nock(FILES).get('/v/clip.mp4').reply(200, Buffer.from('mp4'), { 'Content-Type': 'application/octet-stream' });
    let body;
    nock(API)
      .post('/api/v1/posts', (b) => {
        body = b;
        return true;
      })
      .query(true)
      .reply(201, post('post_5', 'queued'));
    await createPost({ platforms: ['tiktok'], media: [`${FILES}/v/clip.mp4`] });
    expect(String(body)).toContain('filename="clip.mp4"\r\nContent-Type: video/mp4');
  });

  it('adds an extension when the file URL has none', async () => {
    nock(FILES).get('/hydrate/xyz').reply(200, Buffer.from('jpg'), { 'Content-Type': 'image/jpeg' });
    let body;
    nock(API)
      .post('/api/v1/posts', (b) => {
        body = b;
        return true;
      })
      .query(true)
      .reply(201, post('post_4', 'queued'));
    await createPost({ platforms: ['instagram'], media: `${FILES}/hydrate/xyz` });
    expect(String(body)).toContain('filename="xyz.jpg"\r\nContent-Type: image/jpeg');
  });

  it('says so when a file cannot be downloaded', async () => {
    nock(FILES).get('/gone.mp4').reply(404, 'nope');
    await expect(createPost({ platforms: ['tiktok'], media: [`${FILES}/gone.mp4`] })).rejects.toThrow(
      "Couldn't download media file 1 (HTTP 404).",
    );
  });
});

describe('Cancel Scheduled Post', () => {
  it('cancels with DELETE /v1/posts/{id}', async () => {
    nock(API).delete('/api/v1/posts/post_s').reply(200, { id: 'post_s', status: 'cancelled' });
    const result = await appTester(App.creates.cancel_post.operation.perform, bundle({ id: ' post_s ' }));
    expect(result).toEqual({ id: 'post_s', status: 'cancelled' });
  });

  it("surfaces the API's message when the post isn't scheduled (409)", async () => {
    nock(API)
      .delete('/api/v1/posts/post_live')
      .reply(409, { error: { code: 'not_cancellable', message: 'Only scheduled posts can be cancelled.' } });
    await expect(
      appTester(App.creates.cancel_post.operation.perform, bundle({ id: 'post_live' })),
    ).rejects.toThrow('Only scheduled posts can be cancelled.');
  });
});

describe('Create Brand', () => {
  it('creates a brand with POST /v1/profiles', async () => {
    nock(API)
      .post('/api/v1/profiles', { slug: 'acme', name: 'Acme' })
      .reply(201, { slug: 'acme', name: 'Acme', accounts: [] });
    const result = await appTester(
      App.creates.create_brand.operation.perform,
      bundle({ slug: ' Acme ', name: 'Acme' }),
    );
    expect(result).toEqual({ id: 'acme', slug: 'acme', name: 'Acme', accounts: [] });
  });

  it("surfaces the API's message for a taken slug", async () => {
    nock(API)
      .post('/api/v1/profiles')
      .reply(409, { error: { code: 'exists', message: 'A profile with that slug exists.' } });
    await expect(
      appTester(App.creates.create_brand.operation.perform, bundle({ slug: 'acme' })),
    ).rejects.toThrow('A profile with that slug exists.');
  });
});
