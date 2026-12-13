'use strict';

const { apiUrl } = require('./lib/api');

// Checks the key by listing the account's brands, and returns what the
// connection label is built from.
const test = async (z, bundle) => {
  const response = await z.request({ url: apiUrl('/v1/profiles') });
  const brands = (response.data && response.data.data) || [];
  const key = String(bundle.authData.api_key || '').trim();
  const first = brands[0];
  let label;
  if (first) {
    label = first.name || first.slug;
    if (brands.length > 1) label += ` (+${brands.length - 1} more)`;
  } else {
    label = `Key ${key.slice(0, 12)}…`;
  }
  return {
    label,
    brands_count: brands.length,
    brands: brands.map((b) => ({ slug: b.slug, name: b.name })),
  };
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'api_key',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'Your Feedkeeping API key (it starts with `fk_live_`). Create one in the Feedkeeping dashboard under [Agents and API](https://feedkeeping.com/app/agents).',
    },
  ],
  test,
  connectionLabel: '{{label}}',
};
