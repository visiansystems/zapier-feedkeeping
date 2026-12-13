'use strict';

const { apiUrl, withSummary } = require('../lib/api');
const { publishedPost, postOutputFields } = require('../lib/samples');

// Hidden: feeds the Post ID dropdown in Find Post (the 50 newest posts).
module.exports = {
  key: 'post_list',
  noun: 'Post',
  display: {
    label: 'List Posts',
    description: 'Triggers when a post is created. Used to fill the Post ID dropdown.',
    hidden: true,
  },
  operation: {
    type: 'polling',
    perform: async (z) => {
      const response = await z.request({ url: apiUrl('/v1/posts'), params: { limit: 50 } });
      return ((response.data && response.data.data) || []).map((p) => {
        const post = withSummary(p);
        const text = String(p.caption || p.title || '').replace(/\s+/g, ' ').trim();
        return { ...post, label: `${text.length > 60 ? `${text.slice(0, 57)}…` : text || p.id} (${p.status})` };
      });
    },
    sample: { ...publishedPost, label: 'Our launch, in 30 seconds (published)' },
    outputFields: [...postOutputFields, { key: 'label', label: 'Label', type: 'string' }],
  },
};
