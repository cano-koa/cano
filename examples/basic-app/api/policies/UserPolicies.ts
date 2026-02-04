import type { Context, Next } from 'koa';

declare const User: {
  findOne(criteria: object): Promise<unknown>;
};

declare const UserError: new (code: string, message: string) => Error;

class UserPolicies {
  async verifyEmail({ request, params }: Context, next: Next) {
    const { body } = request as { body: { email: string } };
    const { id } = params;
    const { email } = body;
    const criteria: Record<string, unknown> = { email };
    if (id) {
      Object.assign(criteria, { _id: { $ne: id } });
    }
    const user = await User.findOne(criteria);
    if (user) {
      throw new UserError('EmailAlreadyExists', 'The email entered already exists in the system.');
    }
    await next();
  }
}

export default UserPolicies;
