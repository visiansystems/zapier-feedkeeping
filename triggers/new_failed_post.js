'use strict';

const { makePostTrigger } = require('../lib/post-trigger');
const { failedPost } = require('../lib/samples');

module.exports = makePostTrigger({
  key: 'new_failed_post',
  noun: 'Post',
  label: 'New Failed Post',
  description:
    'Triggers when a post fails on every network (failed) or on some of them (partial), with each network\'s reason.',
  statuses: ['failed', 'partial'],
  sample: failedPost,
});
