'use strict';

// Samples copied from real Feedkeeping API responses (ids shortened to
// stay realistic), plus the summary fields this integration adds.

const publishedPost = {
  id: 'post_791b1c7bb3bc4e46bbd8',
  request_id: null,
  job_id: null,
  status: 'published',
  profile: 'default',
  title: null,
  caption: 'Our launch, in 30 seconds',
  platforms: ['discord'],
  media: [],
  scheduled_at: null,
  created_at: '2026-12-13T16:20:21.020Z',
  published_at: '2026-12-13T16:20:21.039Z',
  results: {
    discord: {
      ok: true,
      status: 'published',
      url: 'https://discord.com/channels/1/42/1001',
      error: null,
    },
  },
  live_urls: ['https://discord.com/channels/1/42/1001'],
  failed_platforms: [],
  errors_text: '',
};

const failedPost = {
  id: 'post_7782fd61240c415ba15c',
  request_id: null,
  job_id: null,
  status: 'partial',
  profile: 'default',
  title: null,
  caption: 'Our launch, in 30 seconds',
  platforms: ['discord', 'bluesky'],
  media: [],
  scheduled_at: null,
  created_at: '2026-12-13T16:20:21.078Z',
  published_at: '2026-12-13T16:20:21.086Z',
  results: {
    bluesky: {
      ok: false,
      status: 'failed',
      url: null,
      error: 'No bluesky account connected to this profile.',
    },
    discord: {
      ok: true,
      status: 'published',
      url: 'https://discord.com/channels/1/42/1002',
      error: null,
    },
  },
  live_urls: ['https://discord.com/channels/1/42/1002'],
  failed_platforms: ['bluesky'],
  errors_text: 'bluesky: No bluesky account connected to this profile.',
};

const scheduledPost = {
  id: 'post_406cd141cfdd47e4a7c5',
  request_id: null,
  job_id: null,
  status: 'scheduled',
  profile: 'default',
  title: null,
  caption: 'Our launch, in 30 seconds',
  platforms: ['discord'],
  media: [{ name: 'launch.mp4', type: 'video/mp4', size: 2961 }],
  scheduled_at: '2027-01-15T09:00:00.000Z',
  created_at: '2026-12-13T16:20:21.140Z',
  published_at: null,
  results: {},
  live_urls: [],
  failed_platforms: [],
  errors_text: '',
};

const brand = {
  id: 'default',
  slug: 'default',
  name: 'Acme',
  accounts: [{ platform: 'discord', handle: '#announcements', sandbox: false }],
};

// Output fields shared by every post: labels for the Zap editor.
const postOutputFields = [
  { key: 'id', label: 'Post ID', type: 'string', required: true },
  { key: 'status', label: 'Status', type: 'string' },
  { key: 'profile', label: 'Brand', type: 'string' },
  { key: 'title', label: 'Title', type: 'string' },
  { key: 'caption', label: 'Caption', type: 'string' },
  { key: 'platforms[]', label: 'Networks', type: 'string' },
  { key: 'media[]name', label: 'Media File Name', type: 'string' },
  { key: 'media[]type', label: 'Media Type', type: 'string' },
  { key: 'media[]size', label: 'Media Size (bytes)', type: 'integer' },
  { key: 'scheduled_at', label: 'Scheduled For', type: 'datetime' },
  { key: 'created_at', label: 'Created At', type: 'datetime' },
  { key: 'published_at', label: 'Published At', type: 'datetime' },
  { key: 'live_urls[]', label: 'Live Links', type: 'string' },
  { key: 'failed_platforms[]', label: 'Failed Networks', type: 'string' },
  { key: 'errors_text', label: 'Error Messages', type: 'string' },
];

module.exports = {
  publishedPost,
  failedPost,
  scheduledPost,
  brand,
  postOutputFields,
};
