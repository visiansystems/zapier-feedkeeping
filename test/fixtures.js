'use strict';

// Shapes copied from real Feedkeeping API responses.
const post = (id, status, extra = {}) => ({
  id,
  request_id: null,
  job_id: null,
  status,
  profile: 'default',
  title: null,
  caption: `Post ${id}`,
  platforms: ['discord'],
  media: [],
  scheduled_at: null,
  created_at: '2026-12-13T16:20:21.020Z',
  published_at: status === 'scheduled' ? null : '2026-12-13T16:20:21.039Z',
  results:
    status === 'scheduled'
      ? {}
      : {
          discord: {
            ok: status === 'published',
            status: status === 'published' ? 'published' : 'failed',
            url: status === 'published' ? `https://discord.com/channels/1/42/${id}` : null,
            error: status === 'published' ? null : 'Webhook was deleted.',
          },
        },
  ...extra,
});

const brands = {
  data: [
    { slug: 'default', name: 'Acme', accounts: [{ platform: 'discord', handle: '#announcements', sandbox: false }] },
    { slug: 'side', name: 'Side Project', accounts: [] },
  ],
};

module.exports = { post, brands };
