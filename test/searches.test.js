'use strict';

const zapier = require('zapier-platform-core');
const { nock, API, bundle } = require('./setup');
const { post } = require('./fixtures');
const App = require('../index');

const appTester = zapier.createAppTester(App);
const find = (id) => appTester(App.searches.find_post.operation.perform, bundle({ id }));

describe('Find Post', () => {
  it('returns the post with its results', async () => {
    nock(API).get('/api/v1/posts/post_1').reply(200, post('post_1', 'published'));
    const items = await find('post_1');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'post_1', status: 'published' });
    expect(items[0].live_urls).toHaveLength(1);
  });

  it('returns no result when the post does not exist', async () => {
    nock(API)
      .get('/api/v1/posts/post_nope')
      .reply(404, { error: { code: 'not_found', message: 'Post not found.' } });
    expect(await find('post_nope')).toEqual([]);
  });

  it('still raises other errors', async () => {
    nock(API)
      .get('/api/v1/posts/post_1')
      .reply(401, { error: { code: 'unauthorized', message: 'Missing or invalid API key.' } });
    await expect(find('post_1')).rejects.toThrow(/Missing or invalid API key/);
  });
});
