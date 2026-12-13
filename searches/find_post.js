'use strict';

const { apiUrl, raiseApiError, withSummary } = require('../lib/api');
const { publishedPost, postOutputFields } = require('../lib/samples');

const perform = async (z, bundle) => {
  const id = String(bundle.inputData.id || '').trim();
  if (!id) return [];
  const response = await z.request({
    url: apiUrl(`/v1/posts/${encodeURIComponent(id)}`),
    skipThrowForStatus: true,
  });
  // Not found is an empty result, not an error.
  if (response.status === 404) return [];
  if (response.status >= 400) raiseApiError(response, z);
  return [withSummary(response.data)];
};

module.exports = {
  key: 'find_post',
  noun: 'Post',
  display: {
    label: 'Find Post',
    description: "Finds a post by its ID, with its status and each network's result (live link or error).",
  },
  operation: {
    inputFields: [
      {
        key: 'id',
        label: 'Post ID',
        required: true,
        dynamic: 'post_list.id.label',
        helpText: 'The post ID, which starts with `post_`. Create Post and the post triggers output it.',
      },
    ],
    perform,
    sample: publishedPost,
    outputFields: postOutputFields,
  },
};
