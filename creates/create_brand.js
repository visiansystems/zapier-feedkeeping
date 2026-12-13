'use strict';

const { apiUrl } = require('../lib/api');
const { brand } = require('../lib/samples');

const perform = async (z, bundle) => {
  const slug = String(bundle.inputData.slug || '').trim().toLowerCase();
  const name = bundle.inputData.name ? String(bundle.inputData.name).trim() : undefined;
  const response = await z.request({
    url: apiUrl('/v1/profiles'),
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ slug, name }),
  });
  return { id: response.data.slug, ...response.data };
};

module.exports = {
  key: 'create_brand',
  noun: 'Brand',
  display: {
    label: 'Create Brand',
    description: 'Creates a brand. Connect its social accounts afterwards in Feedkeeping.',
  },
  operation: {
    inputFields: [
      {
        key: 'slug',
        label: 'Slug',
        required: true,
        helpText:
          'A short ID for the brand: lowercase letters, digits, `-` and `_`, up to 48 characters. Example: `acme`.',
      },
      {
        key: 'name',
        label: 'Name',
        required: false,
        helpText: 'The name shown in Feedkeeping. Defaults to the slug.',
      },
    ],
    perform,
    sample: { ...brand, accounts: [] },
    outputFields: [
      { key: 'id', label: 'Brand ID', type: 'string' },
      { key: 'slug', label: 'Brand Slug', type: 'string' },
      { key: 'name', label: 'Brand Name', type: 'string' },
    ],
  },
};
