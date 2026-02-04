import type { Context } from 'koa';

declare const User: {
  generatePassword(email: string): Promise<void>;
};

interface AuthState {
  data: unknown;
  user: {
    signOut(accessToken: string): Promise<void>;
  };
  accessToken: string;
}

class AuthController {
  async signIn({ state, response }: Context & { state: AuthState }) {
    response.body = state.data;
  }

  async signOut({ state, response }: Context & { state: AuthState }) {
    const { user, accessToken } = state;
    await user.signOut(accessToken);
    response.status = 204;
  }

  async generatePassword({ request, response }: Context) {
    const { body } = request as { body: { email: string } };
    await User.generatePassword(body.email);
    response.status = 204;
  }
}

export default AuthController;
