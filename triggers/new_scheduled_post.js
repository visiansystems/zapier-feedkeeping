'use strict';

const { makePostTrigger } = require('../lib/post-trigger');
const { scheduledPost } = require('../lib/samples');

module.exports = makePostTrigger({
  key: 'new_scheduled_post',
  noun: 'Post',
  label: 'New Scheduled Post',
  description: 'Triggers when a post is scheduled to go out later.',
  statuses: ['scheduled'],
  sample: scheduledPost,
});
