import Router from '@koa/router';

declare const AuthPolicies: {
  bearer: (ctx: unknown, next: unknown) => Promise<void>;
  jwt: (ctx: unknown, next: unknown) => Promise<void>;
  localAuth: (ctx: unknown, next: unknown) => Promise<void>;
};

declare const AuthController: {
  signIn: (ctx: unknown) => Promise<void>;
  signOut: (ctx: unknown) => Promise<void>;
  generatePassword: (ctx: unknown) => Promise<void>;
};

const router = new Router({ prefix: '/v1' });
const { bearer, jwt, localAuth } = AuthPolicies;

router.post('/sign-in', localAuth, AuthController.signIn);
router.post('/sign-out', bearer, jwt, AuthController.signOut);
router.post('/recover-password', AuthController.generatePassword);

export default router;
