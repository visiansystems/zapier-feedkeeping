'use strict';

const { apiUrl } = require('../lib/api');
const { brand } = require('../lib/samples');

// Hidden: feeds the Brand dropdowns. A brand's slug is its id in the API.
module.exports = {
  key: 'brand_list',
  noun: 'Brand',
  display: {
    label: 'List Brands',
    description: 'Triggers when a brand is added. Used to fill the Brand dropdowns.',
    hidden: true,
  },
  operation: {
    type: 'polling',
    perform: async (z) => {
      const response = await z.request({ url: apiUrl('/v1/profiles') });
      const brands = (response.data && response.data.data) || [];
      return brands.map((b) => ({ id: b.slug, ...b }));
    },
    sample: brand,
    outputFields: [
      { key: 'id', label: 'Brand ID', type: 'string' },
      { key: 'slug', label: 'Brand Slug', type: 'string' },
      { key: 'name', label: 'Brand Name', type: 'string' },
    ],
  },
};
