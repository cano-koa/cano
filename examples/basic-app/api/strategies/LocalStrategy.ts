import { Strategy } from 'passport-local';
import type { IStrategyOptions, VerifyFunction } from 'passport-local';

declare const User: {
  findOne(criteria: object): Promise<{
    isValidPassword(password: string): boolean;
    toJSON(): unknown;
  } | null>;
};

declare const RequestError: new (code: string, message: string) => Error;

declare const TokenService: {
  createRefreshToken(): string;
  createToken(payload: object): string;
};

declare const UtilService: {
  pickUserField<T>(user: T): T;
};

const verify: VerifyFunction = async (email, password, done) => {
  try {
    const user = await User.findOne({ email });
    if (!user || !user.isValidPassword(password)) {
      throw new RequestError('InvalidCredentials', 'The credentials are invalids.');
    }
    const refreshToken = TokenService.createRefreshToken();
    const accessToken = TokenService.createToken({ user: UtilService.pickUserField(user.toJSON()) });
    return done(null, { accessToken, refreshToken, user });
  } catch (err) {
    return done(err as Error);
  }
};

class LocalStrategy extends Strategy {
  constructor() {
    super(LocalStrategy.options(), verify);
  }

  static options(): IStrategyOptions {
    return {
      usernameField: 'email',
      passwordField: 'password',
      session: false,
    };
  }
}

export default LocalStrategy;
