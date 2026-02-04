import parser from 'koa-bodyparser';
import logger from 'koa-logger';
import cors from '@koa/cors';
import errorMiddleware from './error.js';
import corsOpts from './cors.js';

export default [
  logger(),
  errorMiddleware(),
  cors(corsOpts),
  parser(),
];
