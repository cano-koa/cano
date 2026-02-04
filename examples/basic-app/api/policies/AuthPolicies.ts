import type { Context, Next } from 'koa';

declare const cano: {
  passport: {
    authenticate(strategy: string, callback: Function): (ctx: Context, next: Next) => Promise<void>;
  };
};

declare const AuthorizationError: new (code: string, message: string) => Error;
declare const RequestError: new (code: string, message: string) => Error;
declare const User: {
  findById(id: string): Promise<unknown>;
};

interface AuthState {
  user: {
    roles: string[];
    setDevice(params: { accessToken: string; ip: string; refreshToken: string }): Promise<void>;
  };
  data: unknown;
  accessToken: string;
}

class AuthPolicies {
  role(roles: string | string[]) {
    const rolArray = Array.isArray(roles) ? roles : [roles];
    return async (ctx: Context & { state: AuthState }, next: Next) => {
      const { user } = ctx.state;
      const uRoles = user.roles;
      if (uRoles) {
        let status = false;
        for (let i = 0; i < uRoles.length; i += 1) {
          const role = uRoles[i];
          if (rolArray.includes(role)) {
            status = true;
            break;
          }
        }
        if (status) {
          await next();
          return;
        }
      }
      throw new AuthorizationError('InsufficientPrivileges', "You don't have enough privileges to do this action");
    };
  }

  async localAuth(ctx: Context & { state: AuthState }, next: Next) {
    const cb = async (err: Error | null, data: { accessToken: string; refreshToken: string; user: AuthState['user'] } | null, missingCredentials: unknown) => {
      if (missingCredentials) {
        throw new RequestError('MissingFields', 'You have missing some credentials fields.');
      } else if (err) {
        throw err;
      } else if (data) {
        const { accessToken, refreshToken, user } = data;
        await user.setDevice({ accessToken, ip: ctx.ip, refreshToken });
        ctx.status = 200;
        ctx.state.data = { accessToken, refreshToken };
        await next();
      }
    };
    return cano.passport.authenticate('local', cb)(ctx, next);
  }

  async bearer(ctx: Context & { state: AuthState }, next: Next) {
    const cb = async (err: Error | null, accessToken: string) => {
      if (err) {
        if (err.message === 'Invalid Token') {
          throw new AuthorizationError('InvalidAccessToken', 'Token doesnt exist in redis DB');
        }
        throw err;
      } else {
        ctx.state.accessToken = accessToken;
        await next();
      }
    };
    return cano.passport.authenticate('bearer', cb)(ctx, next);
  }

  async jwt(ctx: Context & { state: AuthState }, next: Next) {
    const cb = async (err: Error | null, payload: { user: { _id: string } }, info: { name?: string } | null) => {
      const { user } = payload;
      if (info && info.name === 'TokenExpiredError') {
        throw new AuthorizationError('InvalidAccessToken', 'The Authentication token has expired');
      }
      if (info && info.name === 'JsonWebTokenError') {
        throw new AuthorizationError('InvalidAccessToken', 'The Authentication token is invalid or was vulnerated');
      }
      if (info) {
        throw new AuthorizationError('InvalidAccessToken', 'Invalid token, Format is Authorization: Bearer [token]');
      }
      if (err) {
        throw err;
      }
      ctx.state.user = await User.findById(user._id) as AuthState['user'];
      await next();
    };
    return cano.passport.authenticate('jwt', cb)(ctx, next);
  }
}

export default AuthPolicies;
