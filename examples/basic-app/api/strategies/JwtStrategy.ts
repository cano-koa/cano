import { ExtractJwt, Strategy } from 'passport-jwt';
import type { StrategyOptionsWithoutRequest, VerifiedCallback } from 'passport-jwt';

class JwtStrategy extends Strategy {
  constructor() {
    super(JwtStrategy.options(), JwtStrategy.verify);
  }

  static options(): StrategyOptionsWithoutRequest {
    return {
      secretOrKey: process.env.JWT_TOKEN_SECRET!,
      jwtFromRequest: ExtractJwt.fromAuthHeaderWithScheme('Bearer'),
    };
  }

  static verify(payload: unknown, done: VerifiedCallback) {
    if (payload) {
      return done(null, payload);
    }
    return done(new Error('Invalid token'), false);
  }
}

export default JwtStrategy;
