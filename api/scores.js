'use strict';
// Vercel serverless function: GET /api/scores?limit=100 and POST /api/scores.
// Storage: Upstash Redis via REST (env vars set by Vercel's Upstash integration). Missing env -> 503.
const { createHandler } = require('../lib/scores-core');
const { createUpstashStore, credentials } = require('../lib/store-upstash');

let store = null;
function getStore() {
  if (store) return store;
  const creds = credentials(process.env);
  if (!creds) return null;
  store = createUpstashStore(creds);
  return store;
}

module.exports = createHandler(getStore);
