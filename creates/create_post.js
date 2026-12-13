'use strict';

const path = require('path');

const FormData = require('form-data');
const mime = require('mime-types');

const { apiUrl, PLATFORMS, withSummary } = require('../lib/api');
const { publishedPost, postOutputFields } = require('../lib/samples');

// Types Feedkeeping (and the networks) expect, by extension. mime-types alone
// says application/mp4 for .mp4, which would not be treated as a video.
const TYPES = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
const typeFor = (name) => TYPES[path.extname(name).toLowerCase()] || mime.lookup(name) || 'application/octet-stream';

const truthy = (v) => v === true || ['true', 'yes', '1'].includes(String(v).toLowerCase());

const asList = (v) =>
  (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v])
    .flatMap((x) => String(x).split(','))
    .map((x) => x.trim())
    .filter(Boolean);

const fileNameFrom = (response, url, index) => {
  const cd = response.headers.get('content-disposition') || '';
  const star = cd.match(/filename\*\s*=\s*(?:UTF-8|utf-8)?''([^;]+)/);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
    } catch (e) {
      // fall through
    }
  }
  const plain = cd.match(/filename\s*=\s*"?([^";]+)"?/);
  if (plain) return plain[1].trim();
  try {
    const last = new URL(response.url || url).pathname.split('/').filter(Boolean).pop();
    if (last) return decodeURIComponent(last);
  } catch (e) {
    // fall through
  }
  return `file-${index + 1}`;
};

// Downloads one file a Zap hands us (a hydrated file URL) as a stream, and
// works out its name and MIME type so Feedkeeping treats a video as a video.
const openFile = async (z, url, index) => {
  if (!/^https?:\/\//i.test(String(url))) {
    throw new z.errors.Error(
      `Media file ${index + 1} is not a file. Map a file (or a public file URL) from an earlier step.`,
      'bad_media',
      400,
    );
  }
  const response = await z.request({ url, method: 'GET', raw: true, skipThrowForStatus: true });
  if (response.status >= 400) {
    throw new z.errors.Error(
      `Couldn't download media file ${index + 1} (HTTP ${response.status}).`,
      'media_download_failed',
      response.status,
    );
  }
  let name = fileNameFrom(response, url, index).replace(/[\\/\r\n"]/g, '_');
  let type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!type || type === 'application/octet-stream' || type === 'binary/octet-stream' || type === 'application/mp4') {
    type = typeFor(name);
  }
  if (!path.extname(name) && mime.extension(type)) {
    name = `${name}.${mime.extension(type)}`;
  }
  const length = Number(response.headers.get('content-length'));
  return {
    stream: response.body,
    options: {
      filename: name,
      contentType: type,
      ...(Number.isFinite(length) && length > 0 ? { knownLength: length } : {}),
    },
  };
};

const parseOptions = (z, raw) => {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'object') return raw;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    return parsed;
  } catch (e) {
    throw new z.errors.Error(
      'Network Options must be a JSON object keyed by network, for example {"youtube": {"privacy_status": "unlisted"}}.',
      'bad_options',
      400,
    );
  }
};

const perform = async (z, bundle) => {
  const input = bundle.inputData;
  const platforms = asList(input.platforms);
  const files = asList(input.media);
  const options = parseOptions(z, input.options);
  const post = {
    profile: input.profile || undefined,
    platforms,
    caption: input.caption || undefined,
    title: input.title || undefined,
    scheduled_at: input.scheduled_at || undefined,
    options,
    draft: truthy(input.draft) || undefined,
    require_approval: truthy(input.require_approval) || undefined,
  };
  const params = truthy(input.wait_for_results) ? {} : { async: '1' };

  let response;
  if (!files.length) {
    response = await z.request({
      url: apiUrl('/v1/posts'),
      method: 'POST',
      params,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(post),
    });
  } else {
    const opened = [];
    for (let i = 0; i < files.length; i++) opened.push(await openFile(z, files[i], i));
    const form = new FormData();
    for (const [k, v] of Object.entries(post)) {
      if (v === undefined) continue;
      if (k === 'platforms') v.forEach((p) => form.append('platforms[]', p));
      else if (k === 'options') form.append('options', JSON.stringify(v));
      else form.append(k, String(v));
    }
    opened.forEach((f) => form.append('media[]', f.stream, f.options));
    response = await z.request({
      url: apiUrl('/v1/posts'),
      method: 'POST',
      params,
      headers: { Accept: 'application/json' },
      body: form,
    });
  }

  const body = response.data;
  // 202: held as a draft or waiting for approval (no post yet).
  if (response.status === 202) {
    return { id: body.approval_id, ...body, held: true };
  }
  return withSummary(body);
};

module.exports = {
  key: 'create_post',
  noun: 'Post',
  display: {
    label: 'Create Post',
    description: 'Publishes or schedules a post, with optional video, images or a PDF, on one or more networks.',
  },
  operation: {
    inputFields: [
      {
        key: 'profile',
        label: 'Brand',
        dynamic: 'brand_list.slug.name',
        required: false,
        helpText: 'The brand to post from. Leave empty for your default brand.',
      },
      {
        key: 'platforms',
        label: 'Networks',
        required: true,
        list: true,
        choices: PLATFORMS,
        helpText: 'Where to post. The brand needs an account connected on each network.',
      },
      {
        key: 'caption',
        label: 'Caption',
        type: 'text',
        required: false,
        helpText: 'The text of the post. Needed unless you attach media.',
      },
      {
        key: 'title',
        label: 'Title',
        type: 'string',
        required: false,
        helpText: 'For networks that use a title (YouTube, Pinterest, Reddit, DEV). Defaults to the caption.',
      },
      {
        key: 'media',
        label: 'Media',
        type: 'file',
        list: true,
        required: false,
        helpText:
          'Up to 20 files: one video, several images (a carousel) or one PDF. Map files from an earlier step, or public file URLs.',
      },
      {
        key: 'scheduled_at',
        label: 'Schedule For',
        type: 'datetime',
        required: false,
        helpText: 'Publish at this date and time. Leave empty to publish now.',
      },
      {
        key: 'draft',
        label: 'Save as Draft',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Yes saves it as a draft in Feedkeeping instead of publishing.',
      },
      {
        key: 'require_approval',
        label: 'Require Approval',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Yes holds the post until someone approves it in Feedkeeping.',
      },
      {
        key: 'wait_for_results',
        label: 'Wait for Results',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText:
          "Yes waits until every network has answered, so this step outputs the live links. Zapier stops waiting after about 30 seconds, so leave it at No for video; use the New Published Post or New Failed Post trigger, or Find Post, to get the results.",
      },
      {
        key: 'options',
        label: 'Network Options (JSON)',
        type: 'code',
        required: false,
        helpText:
          'Optional settings per network, as JSON keyed by network. Example: `{"youtube": {"privacy_status": "unlisted"}, "linkedin": {"first_comment": "Link in here"}}`. See the [field list](https://feedkeeping.com/docs#per-network-fields).',
      },
    ],
    perform,
    sample: publishedPost,
    outputFields: [
      ...postOutputFields,
      { key: 'approval_id', label: 'Approval ID (Held Posts)', type: 'string' },
      { key: 'message', label: 'Message (Held Posts)', type: 'string' },
    ],
  },
};
