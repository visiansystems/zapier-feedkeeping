'use strict';

const { apiUrl, withSummary } = require('./api');
const { postOutputFields } = require('./samples');

// Feedkeeping lists posts newest first (by creation time). We ask for the
// largest page so a post scheduled long ago still shows up when it goes out.
const LIMIT = 200;

const listPosts = async (z, status) => {
  const response = await z.request({
    url: apiUrl('/v1/posts'),
    params: { status, limit: LIMIT },
  });
  return (response.data && response.data.data) || [];
};

// Builds a polling trigger for posts in one or more statuses. Each post's id
// is unique and stable, so Zapier's deduper sees every post once.
const makePostTrigger = ({ key, noun, label, description, statuses, sample }) => ({
  key,
  noun,
  display: { label, description },
  operation: {
    type: 'polling',
    inputFields: [
      {
        key: 'profile',
        label: 'Brand',
        dynamic: 'brand_list.slug.name',
        required: false,
        helpText: 'Only posts from this brand. Leave empty for every brand.',
      },
    ],
    perform: async (z, bundle) => {
      const lists = await Promise.all(statuses.map((s) => listPosts(z, s)));
      const seen = new Set();
      const posts = lists
        .flat()
        .filter((p) => p && p.id && !seen.has(p.id) && seen.add(p.id))
        .filter((p) => !bundle.inputData.profile || p.profile === bundle.inputData.profile)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      return posts.map(withSummary);
    },
    sample,
    outputFields: postOutputFields,
  },
});

module.exports = { makePostTrigger };
