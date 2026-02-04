import Router from '@koa/router';

declare const AuthPolicies: {
  bearer: (ctx: unknown, next: unknown) => Promise<void>;
  jwt: (ctx: unknown, next: unknown) => Promise<void>;
  role: (role: string) => (ctx: unknown, next: unknown) => Promise<void>;
};

declare const UserPolicies: {
  verifyEmail: (ctx: unknown, next: unknown) => Promise<void>;
};

declare const UserController: {
  create: (ctx: unknown) => Promise<void>;
  get: (ctx: unknown) => Promise<void>;
  getMe: (ctx: unknown) => Promise<void>;
  getById: (ctx: unknown) => Promise<void>;
  updateById: (ctx: unknown) => Promise<void>;
  updateMePassword: (ctx: unknown) => Promise<void>;
  deleteById: (ctx: unknown) => Promise<void>;
};

const router = new Router({ prefix: '/v1/users' });
const { bearer, jwt, role } = AuthPolicies;
const { verifyEmail } = UserPolicies;
const isAdmin = role('admin');

router.post('/', bearer, jwt, isAdmin, verifyEmail, UserController.create);
router.get('/', bearer, jwt, isAdmin, UserController.get);
router.get('/me', bearer, jwt, UserController.getMe);
router.get('/:id', bearer, jwt, isAdmin, UserController.getById);
router.put('/me', bearer, jwt, UserController.updateById);
router.put('/me/password', bearer, jwt, UserController.updateMePassword);
router.put('/:id', bearer, jwt, isAdmin, verifyEmail, UserController.updateById);
router.delete('/:id', bearer, jwt, isAdmin, UserController.deleteById);

export default router;
