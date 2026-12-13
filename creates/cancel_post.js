'use strict';

const { apiUrl } = require('../lib/api');

const perform = async (z, bundle) => {
  const id = String(bundle.inputData.id || '').trim();
  const response = await z.request({
    url: apiUrl(`/v1/posts/${encodeURIComponent(id)}`),
    method: 'DELETE',
  });
  return response.data;
};

module.exports = {
  key: 'cancel_post',
  noun: 'Scheduled Post',
  display: {
    label: 'Cancel Scheduled Post',
    description:
      "Cancels a post that is scheduled for later. Posts that are already live aren't removed from the networks.",
  },
  operation: {
    inputFields: [
      {
        key: 'id',
        label: 'Post ID',
        required: true,
        dynamic: 'new_scheduled_post.id.caption',
        helpText: 'The ID of the scheduled post (it starts with `post_`), for example from New Scheduled Post or Create Post.',
      },
    ],
    perform,
    sample: { id: 'post_406cd141cfdd47e4a7c5', status: 'cancelled' },
    outputFields: [
      { key: 'id', label: 'Post ID', type: 'string' },
      { key: 'status', label: 'Status', type: 'string' },
    ],
  },
};
