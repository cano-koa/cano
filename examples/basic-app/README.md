# Cano Basic App

Example application for Cano Framework v2.0 with TypeScript and ES Modules.

## Requirements

- Node.js 18+
- MongoDB

## Environment Variables

| Variable | Description |
| ------ | ------ |
| PORT | Current port of the app (default: 20145) |
| NODE_ENV | Current environment of app |
| MONGODB_URI | URI of connection to mongodb |
| JWT_TOKEN_SECRET | The JWT secret key |
| EMAIL_USER | Email emitter mails |
| PASSWORD_USER | Password emitter mails |
| FROM_MAIL | Text name for emitter mails |

## Setup

1. Copy `.env-example` to `.env` and configure your environment variables:
```sh
cp .env-example .env
```

2. Install dependencies:
```sh
pnpm install
```

3. Start MongoDB (if not running):
```sh
docker run -d -p 27017:27017 mongo:7
```

## Development

Run in development mode with hot reload:
```sh
pnpm dev
```

## Production

Run in production:
```sh
pnpm start
```

## Type Checking

Verify TypeScript types:
```sh
pnpm typecheck
```

## API Endpoints

### Authentication
- `POST /v1/sign-in` - Login with email/password
- `POST /v1/sign-out` - Logout (requires auth)
- `POST /v1/recover-password` - Request password recovery

### Users
- `POST /v1/users` - Create user (admin only)
- `GET /v1/users` - List users (admin only)
- `GET /v1/users/me` - Get current user
- `GET /v1/users/:id` - Get user by ID (admin only)
- `PUT /v1/users/me` - Update current user
- `PUT /v1/users/me/password` - Change password
- `PUT /v1/users/:id` - Update user (admin only)
- `DELETE /v1/users/:id` - Delete user (admin only)
