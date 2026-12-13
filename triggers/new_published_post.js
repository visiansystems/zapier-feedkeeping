'use strict';

const { makePostTrigger } = require('../lib/post-trigger');
const { publishedPost } = require('../lib/samples');

module.exports = makePostTrigger({
  key: 'new_published_post',
  noun: 'Post',
  label: 'New Published Post',
  description: 'Triggers when a post is live on every network it was sent to.',
  statuses: ['published'],
  sample: publishedPost,
});
