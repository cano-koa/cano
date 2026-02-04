import type { Context, Next } from 'koa';

declare const CanoError: {
  handler(err: unknown): {
    original: unknown;
    fullContent: unknown;
    status: number;
  };
};

declare const cano: {
  log: {
    error(...args: unknown[]): void;
  };
};

export default () => async (ctx: Context, next: Next) => {
  try {
    await next();
  } catch (err) {
    const error = CanoError.handler(err);
    cano.log.error('-->', error.original);
    ctx.response.body = error.fullContent;
    ctx.response.status = error.status;
  }
};
