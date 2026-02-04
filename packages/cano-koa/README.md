# cano-koa

Core framework for Cano - a modular Koa-based microframework with cube plugin architecture.

## Installation

```bash
npm install cano-koa
# or
pnpm add cano-koa
```

## Usage

```typescript
import Cano from 'cano-koa';

const cano = new Cano(__dirname);
await cano.up();
```

## Configuration

Create configuration files in the `config/` directory:

### config/cubes.ts

```typescript
import ControllersCube from 'cano-cube-controllers';
import ServicesCube from 'cano-cube-services';
import RoutersCube from 'cano-cube-routers';

export default [ControllersCube, ServicesCube, RoutersCube];
```

### config/web.ts

```typescript
export default {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
};
```

### config/middlewares.ts

```typescript
import cors from '@koa/cors';
import bodyParser from 'koa-bodyparser';

export default [cors(), bodyParser()];
```

## Project Structure

```
my-app/
├── api/
│   ├── controllers/
│   ├── services/
│   ├── routers/
│   └── models/
├── config/
│   ├── cubes.ts
│   ├── web.ts
│   └── middlewares.ts
└── app.ts
```

## API

### Cano

```typescript
class Cano extends Koa {
  constructor(rootPath: string);

  app: CanoApp;
  log: Logger;

  up(): Promise<Server>;
}
```

### CanoApp

```typescript
interface CanoApp {
  paths: {
    root: string;
    config: string;
    api: string;
  };
  config: AppConfig;
  controllers?: Record<string, unknown>;
  services?: Record<string, unknown>;
  policies?: Record<string, unknown>;
  models?: Record<string, unknown>;
  routers?: Record<string, unknown>;
}
```

## Global Access

The Cano instance is available globally:

```typescript
// Access from anywhere
const cano = globalThis.cano;
```

## Related Packages

- [cano-cube](../cano-cube) - Base Cube class
- [cano-cube-controllers](../cano-cube-controllers) - Controller loader
- [cano-cube-services](../cano-cube-services) - Service loader
- [cano-cube-routers](../cano-cube-routers) - Router loader
- [cano-cube-mongoose](../cano-cube-mongoose) - Mongoose integration

## License

Apache-2.0
