import jwt from 'jsonwebtoken';
import randtoken from 'rand-token';

class TokenService {
  createRefreshToken(): string {
    return randtoken.uid(256);
  }

  createToken(payload: object, expiresIn: string | number = '3d'): string {
    return jwt.sign(payload, process.env.JWT_TOKEN_SECRET!, { expiresIn } as jwt.SignOptions);
  }
}

export default TokenService;
