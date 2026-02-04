# Cano Framework

A modular Koa-based microframework with a "cube" plugin architecture for Node.js.

## Features

- **Modular Architecture**: Build applications using composable "cubes" (plugins)
- **TypeScript First**: Full TypeScript support with type definitions
- **Koa 3.x**: Built on the latest Koa with async/await
- **Lifecycle Hooks**: Cubes follow a validate → prepare → up lifecycle
- **Convention over Configuration**: Sensible defaults with easy customization

## Packages

| Package | Version | Description |
|---------|---------|-------------|
| [cano-koa](./packages/cano-koa) | 2.0.0 | Core framework |
| [cano-cube](./packages/cano-cube) | 2.0.0 | Base Cube class |
| [cano-cube-controllers](./packages/cano-cube-controllers) | 2.0.0 | Controller loader |
| [cano-cube-services](./packages/cano-cube-services) | 2.0.0 | Service loader |
| [cano-cube-policies](./packages/cano-cube-policies) | 2.0.0 | Policy loader |
| [cano-cube-routers](./packages/cano-cube-routers) | 2.0.0 | Router loader (@koa/router) |
| [cano-cube-passport](./packages/cano-cube-passport) | 2.0.0 | Passport.js integration |
| [cano-cube-mongoose](./packages/cano-cube-mongoose) | 3.0.0 | Mongoose model loader |
| [cano-cube-error](./packages/cano-cube-error) | 3.0.0 | Error handling |
| [mongoose-model-class](./packages/mongoose-model-class) | 3.0.0 | Class-based Mongoose models |

## Quick Start

### Installation

```bash
npm install cano-koa cano-cube-controllers cano-cube-routers
# or
pnpm add cano-koa cano-cube-controllers cano-cube-routers
```

### Basic Usage

```typescript
// app.ts
import Cano from 'cano-koa';

const cano = new Cano(__dirname);
await cano.up();
```

```typescript
// config/cubes.ts
import ControllersCube from 'cano-cube-controllers';
import RoutersCube from 'cano-cube-routers';

export default [ControllersCube, RoutersCube];
```

```typescript
// config/web.ts
export default {
  port: 3000,
  env: process.env.NODE_ENV || 'development',
};
```

```typescript
// api/controllers/UserController.ts
export default class UserController {
  async list() {
    return { users: [] };
  }
}
```

```typescript
// api/routers/users.ts
import Router from '@koa/router';

const router = new Router();

router.get('/users', async (ctx) => {
  ctx.body = await UserController.list();
});

export default router;
```

## Project Structure

```
my-app/
├── api/
│   ├── controllers/     # Controller classes
│   ├── services/        # Service classes
│   ├── policies/        # Policy middleware
│   ├── routers/         # Route definitions
│   ├── models/          # Mongoose models
│   ├── strategies/      # Passport strategies
│   └── errors/          # Error definitions
├── config/
│   ├── cubes.ts         # Cube configuration
│   ├── web.ts           # Web server config
│   ├── database.ts      # Database config
│   └── middlewares.ts   # Koa middlewares
└── app.ts               # Entry point
```

## Creating a Cube

```typescript
import { Cube } from 'cano-cube';
import type { CanoInstance } from 'cano-cube';

export class MyCube extends Cube {
  constructor(cano: CanoInstance) {
    super(cano);
  }

  // Validate configuration
  async validate(): Promise<boolean> {
    return true;
  }

  // Prepare resources
  async prepare(): Promise<boolean> {
    if (!this.cano.app.myFeature) {
      this.cano.app.myFeature = {};
    }
    return true;
  }

  // Start the cube
  async up(): Promise<void> {
    // Initialize your feature
    this.bindToCano(myMiddleware);
  }
}

export default MyCube;
```

## Requirements

- Node.js 18+
- ES Modules (`"type": "module"` in package.json)

## Migration from v1.x

See [MIGRATION.md](./MIGRATION.md) for upgrade instructions.

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Type check
pnpm typecheck
```

## License

Apache-2.0

## Authors

- Ernesto Rojas <ernesto20145@gmail.com>
- Antonio Mejias
