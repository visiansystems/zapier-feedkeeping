'use strict';

// Where the Feedkeeping API lives. Override with the FEEDKEEPING_API_URL
// environment variable (for example a local server in tests).
const apiBase = () =>
  (process.env.FEEDKEEPING_API_URL || 'https://feedkeeping.com/api').replace(
    /\/+$/,
    '',
  );

const apiUrl = (path) => `${apiBase()}${path}`;

const isApiRequest = (url) =>
  typeof url === 'string' && url.startsWith(`${apiBase()}/`);

// The networks Feedkeeping publishes to (the Platform enum in
// https://feedkeeping.com/openapi.json), with their display names.
const PLATFORMS = [
  { value: 'tiktok', label: 'TikTok', sample: 'tiktok' },
  { value: 'instagram', label: 'Instagram', sample: 'instagram' },
  { value: 'youtube', label: 'YouTube', sample: 'youtube' },
  { value: 'linkedin', label: 'LinkedIn', sample: 'linkedin' },
  { value: 'facebook', label: 'Facebook', sample: 'facebook' },
  { value: 'x', label: 'X (Twitter)', sample: 'x' },
  { value: 'threads', label: 'Threads', sample: 'threads' },
  { value: 'pinterest', label: 'Pinterest', sample: 'pinterest' },
  { value: 'reddit', label: 'Reddit', sample: 'reddit' },
  { value: 'bluesky', label: 'Bluesky', sample: 'bluesky' },
  { value: 'google-business', label: 'Google Business Profile', sample: 'google-business' },
  { value: 'discord', label: 'Discord', sample: 'discord' },
  { value: 'telegram', label: 'Telegram', sample: 'telegram' },
  { value: 'slack', label: 'Slack', sample: 'slack' },
  { value: 'mastodon', label: 'Mastodon', sample: 'mastodon' },
  { value: 'devto', label: 'DEV (dev.to)', sample: 'devto' },
  { value: 'hashnode', label: 'Hashnode', sample: 'hashnode' },
];

// Adds the API key, but only to requests for the Feedkeeping API: the same
// request client also downloads the files a Zap hands us, and those hosts
// must never see the key.
const addApiKey = (request, z, bundle) => {
  if (isApiRequest(request.url) && bundle.authData && bundle.authData.api_key) {
    request.headers = request.headers || {};
    request.headers.Authorization = `Bearer ${String(bundle.authData.api_key).trim()}`;
  }
  if (isApiRequest(request.url)) {
    // Let handleErrors raise 429s, so the user sees Feedkeeping's message.
    request.throwForThrottlingEarly = false;
  }
  return request;
};

const errorFrom = (response) => {
  let body = response.data;
  if (body === undefined || body === null || typeof body !== 'object') {
    try {
      body = JSON.parse(response.content);
    } catch (e) {
      body = null;
    }
  }
  const err = body && body.error;
  return {
    code: (err && err.code) || `http_${response.status}`,
    message:
      (err && err.message) ||
      `Feedkeeping answered ${response.status}${response.content ? `: ${String(response.content).slice(0, 200)}` : ''}`,
  };
};

// Turns API errors ({"error":{"code","message"}}) into Zapier errors that
// show Feedkeeping's own message to the user.
const handleErrors = (response, z) => {
  if (!response.request || response.request.raw) return response;
  if (!isApiRequest(response.request.url)) return response;
  if (response.status < 400) return response;
  if (response.request.skipThrowForStatus) return response;
  return raiseApiError(response, z);
};

// Throws the Zapier error for a failed API response.
const raiseApiError = (response, z) => {
  const { code, message } = errorFrom(response);
  if (response.status === 429) {
    const retryAfter = Number(response.getHeader && response.getHeader('retry-after'));
    throw new z.errors.ThrottledError(message, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60);
  }
  if (response.status === 401) {
    throw new z.errors.Error(
      `${message} Check the API key in your Feedkeeping connection (Agents and API in the Feedkeeping dashboard).`,
      'AuthenticationError',
      401,
    );
  }
  throw new z.errors.Error(message, code, response.status);
};

// A short summary of a post's per-network results, added to every post we
// output so Zap steps can use the live links without digging.
const withSummary = (post) => {
  if (!post || typeof post !== 'object' || !post.id) return post;
  const results = post.results || {};
  const entries = Object.entries(results);
  return {
    ...post,
    live_urls: entries.map(([, r]) => r && r.url).filter(Boolean),
    failed_platforms: entries
      .filter(([, r]) => r && r.status === 'failed')
      .map(([platform]) => platform),
    errors_text: entries
      .filter(([, r]) => r && r.error)
      .map(([platform, r]) => `${platform}: ${r.error}`)
      .join('\n'),
  };
};

module.exports = {
  apiBase,
  apiUrl,
  isApiRequest,
  PLATFORMS,
  addApiKey,
  handleErrors,
  raiseApiError,
  withSummary,
};
