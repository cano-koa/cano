import type { Context, Next } from 'koa';

declare const cano: {
  log: {
    info(...args: unknown[]): void;
    error(...args: unknown[]): void;
  };
  passport: {
    authenticate(strategy: string, callback: Function): (ctx: Context, next: Next) => Promise<void>;
  };
};

class AuthPolice {
  async apikey({ request, response }: Context, next: Next) {
    const { body } = request as { body: { token?: string } };
    cano.log.info('AuthPolice');
    if (body.token) {
      await next();
    } else if (request.query) {
      await next();
    } else {
      await next();
      throw new Error('Token not found');
    }
  }

  async bearer(ctx: Context, next: Next) {
    const cb = async (err: Error | null) => {
      if (err) {
        cano.log.error(err);
        if (err.message === 'Invalid Token') {
          ctx.status = 401;
          ctx.body = {
            message: 'Invalid token',
            code: 'InvalidAccessToken',
          };
          return;
        }
        ctx.status = 500;
        ctx.body = err;
      } else {
        await next();
      }
    };
    return cano.passport.authenticate('bearer', cb)(ctx, next);
  }
}

export default AuthPolice;
