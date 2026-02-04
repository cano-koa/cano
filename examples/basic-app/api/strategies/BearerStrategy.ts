import { Strategy } from 'passport-http-bearer';
import type { VerifyFunction } from 'passport-http-bearer';

declare const User: {
  findOne(criteria: object): Promise<unknown>;
};

const verify: VerifyFunction = async (accessToken, done) => {
  const criteria = {
    devices: { $elemMatch: { accessToken, status: true } },
  };
  const user = await User.findOne(criteria);
  if (!user) {
    return done(new Error('Invalid Token'));
  }
  done(null, accessToken);
};

class BearerStrategy extends (Strategy as new (verify: VerifyFunction) => Strategy<VerifyFunction>) {
  constructor() {
    super(verify);
  }

  static options() {
    return { strategyName: 'bearer' };
  }
}

export default BearerStrategy;
