import type { Context } from 'koa';

declare const User: {
  create(data: unknown): Promise<{ toJSON(): unknown }>;
  get(query: unknown): Promise<{ collection: unknown[]; pagination: Record<string, string> }>;
  getById(id: string, query?: unknown): Promise<unknown>;
  updateById(id: string, data: unknown): Promise<void>;
  deleteById(id: string): Promise<void>;
};

declare const UtilService: {
  pickUserField<T>(user: T): T;
};

interface UserState {
  user: {
    _id: string;
    toJSON(): unknown;
    changePassword(body: unknown): Promise<void>;
  };
}

class UserController {
  async changePassword({ request, params, response }: Context) {
    const { body } = request as { body: unknown };
    const { id } = params;
    const user = await User.getById(id) as UserState['user'];
    await user.changePassword(body);
    response.status = 204;
  }

  async create({ request, response }: Context) {
    const { body } = request as { body: unknown };
    const user = await User.create(body);
    response.status = 201;
    response.body = UtilService.pickUserField(user.toJSON());
  }

  async get({ request, response }: Context) {
    const { query } = request;
    const { collection, pagination } = await User.get(query);
    response.set('X-Pagination-Total-Count', pagination['X-0-Total-Count']);
    response.set('X-Pagination-Limit', pagination['X-Pagination-Limit']);
    response.status = 200;
    response.body = collection;
  }

  async getById({ request, params, response }: Context) {
    const { query } = request;
    const { id } = params;
    response.status = 200;
    response.body = await User.getById(id, query);
  }

  async getMe({ state, response }: Context & { state: UserState }) {
    response.status = 200;
    response.body = UtilService.pickUserField(state.user.toJSON());
  }

  async updateMePassword({ state, response, request }: Context & { state: UserState }) {
    const { body } = request as { body: unknown };
    await state.user.changePassword(body);
    response.status = 204;
  }

  async updateById({ params, state, request, response }: Context & { state: UserState }) {
    const { id } = params;
    const { body } = request as { body: unknown };
    if (id) {
      await User.updateById(id, body);
    } else {
      await User.updateById(state.user._id, body);
    }
    response.status = 204;
  }

  async deleteById({ params, response }: Context) {
    const { id } = params;
    await User.deleteById(id);
    response.status = 204;
  }
}

export default UserController;
