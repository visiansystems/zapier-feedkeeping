'use strict';

const authentication = require('./authentication');
const { addApiKey, handleErrors } = require('./lib/api');

const brandList = require('./triggers/brand_list');
const postList = require('./triggers/post_list');
const newPublishedPost = require('./triggers/new_published_post');
const newFailedPost = require('./triggers/new_failed_post');
const newScheduledPost = require('./triggers/new_scheduled_post');
const createPost = require('./creates/create_post');
const cancelPost = require('./creates/cancel_post');
const createBrand = require('./creates/create_brand');
const findPost = require('./searches/find_post');

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,

  // We trim and parse input ourselves (see creates/create_post.js).
  flags: { cleanInputData: false },

  authentication,
  beforeRequest: [addApiKey],
  afterResponse: [handleErrors],

  triggers: {
    [brandList.key]: brandList,
    [postList.key]: postList,
    [newPublishedPost.key]: newPublishedPost,
    [newFailedPost.key]: newFailedPost,
    [newScheduledPost.key]: newScheduledPost,
  },
  creates: {
    [createPost.key]: createPost,
    [cancelPost.key]: cancelPost,
    [createBrand.key]: createBrand,
  },
  searches: {
    [findPost.key]: findPost,
  },
  resources: {},
};
