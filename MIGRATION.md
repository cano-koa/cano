# Migration Guide: v1.x to v2.0

This guide covers migrating from Cano Framework v1.x to v2.0.

## Breaking Changes

### 1. Node.js 18+ Required

v2.0 requires Node.js 18 or higher.

```json
// package.json
{
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### 2. ES Modules

v2.0 uses ES Modules instead of CommonJS.

```json
// package.json
{
  "type": "module"
}
```

**Before (v1.x):**
```javascript
const Cano = require('cano-koa');
const ControllersCube = require('cano-cube-controllers');
```

**After (v2.0):**
```typescript
import Cano from 'cano-koa';
import ControllersCube from 'cano-cube-controllers';
```

### 3. TypeScript Support

All packages now include TypeScript definitions. You can use TypeScript directly:

```typescript
import Cano from 'cano-koa';
import type { CanoInstance, CanoApp } from 'cano-koa';
```

### 4. Router Package Change

`koa-router` has been replaced with `@koa/router` (the official Koa router).

**Before (v1.x):**
```javascript
const Router = require('koa-router');
```

**After (v2.0):**
```typescript
import Router from '@koa/router';
```

### 5. Mongoose Model Class Hooks

The `beforeRemove`/`afterRemove` hooks have been renamed to `beforeDelete`/`afterDelete` because Mongoose 6+ deprecated `remove()` in favor of `deleteOne()`.

**Before (v1.x):**
```javascript
class User extends MongooseModelClass {
  beforeRemove(doc, next) {
    // cleanup
    next();
  }

  afterRemove(doc, next) {
    // post cleanup
    next();
  }
}
```

**After (v2.0):**
```typescript
class User extends MongooseModelClass<UserDocument> {
  async beforeDelete(doc: HydratedDocument<UserDocument>) {
    // cleanup (no need for next())
  }

  async afterDelete(doc: HydratedDocument<UserDocument>) {
    // post cleanup
  }
}
```

> Note: The old `beforeRemove`/`afterRemove` names still work but are deprecated.

### 6. Mongoose Connection Options

Deprecated Mongoose options have been removed:

**Before (v1.x):**
```javascript
// config/database.js
module.exports = {
  stores: {
    mongo: {
      adapter: 'mongoose',
      connection: { uri: 'mongodb://localhost/mydb' },
      options: {
        useNewUrlParser: true,    // Removed
        useCreateIndex: true,     // Removed
        useUnifiedTopology: true, // Removed
        poolSize: 10,             // Changed
      }
    }
  }
};
```

**After (v2.0):**
```typescript
// config/database.ts
export default {
  stores: {
    mongo: {
      adapter: 'mongoose',
      connection: { uri: 'mongodb://localhost/mydb' },
      options: {
        maxPoolSize: 10,  // Renamed from poolSize
      }
    }
  },
  storeDefault: 'mongo'
};
```

### 7. Async Lifecycle Hooks

Cube lifecycle methods are now fully async. No need for `next()` callbacks.

**Before (v1.x):**
```javascript
class MyCube extends Cube {
  prepare() {
    return new Promise((resolve) => {
      // setup
      resolve();
    });
  }
}
```

**After (v2.0):**
```typescript
class MyCube extends Cube {
  async prepare(): Promise<boolean> {
    // setup
    return true;
  }
}
```

## Step-by-Step Migration

### Step 1: Update Node.js

Ensure you're running Node.js 18+:

```bash
node --version  # Should be v18.0.0 or higher
```

### Step 2: Update package.json

```json
{
  "type": "module",
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### Step 3: Update Dependencies

```bash
npm install cano-koa@2 cano-cube@2 cano-cube-controllers@2 cano-cube-services@2 \
  cano-cube-policies@2 cano-cube-routers@2 cano-cube-error@3 \
  cano-cube-mongoose@3 cano-cube-passport@2 mongoose-model-class@3

# If using routers, also install:
npm install @koa/router
```

### Step 4: Convert to ES Modules

Rename `.js` files to `.mjs` or add `"type": "module"` to package.json.

Update all `require()` to `import`:

```javascript
// Before
const something = require('something');
module.exports = MyClass;

// After
import something from 'something';
export default MyClass;
```

### Step 5: Update Config Files

```typescript
// config/cubes.ts
import ControllersCube from 'cano-cube-controllers';
import ServicesCube from 'cano-cube-services';
import RoutersCube from 'cano-cube-routers';

export default [ControllersCube, ServicesCube, RoutersCube];
```

```typescript
// config/web.ts
export default {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
};
```

### Step 6: Update Models

```typescript
// api/models/User.ts
import { MongooseModelClass } from 'mongoose-model-class';
import type { Document, HydratedDocument } from 'mongoose';

interface UserDocument extends Document {
  name: string;
  email: string;
}

class User extends MongooseModelClass<UserDocument> {
  schema() {
    return {
      name: { type: String, required: true },
      email: { type: String, required: true },
    };
  }

  options() {
    return { timestamps: true };
  }

  // Updated hook name
  async beforeDelete(doc: HydratedDocument<UserDocument>) {
    console.log(`Deleting user: ${doc.name}`);
  }
}

export default User;
```

### Step 7: Update Routers

```typescript
// api/routers/users.ts
import Router from '@koa/router';  // Changed package

const router = new Router();

router.get('/users', async (ctx) => {
  ctx.body = { users: [] };
});

export default router;
```

### Step 8: Update Entry Point

```typescript
// app.ts
import Cano from 'cano-koa';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const cano = new Cano(__dirname);

cano.up().then(() => {
  console.log('Server started');
}).catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
```

## TypeScript Configuration

If using TypeScript, create or update `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "./dist"
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

## Troubleshooting

### ERR_REQUIRE_ESM

If you see this error, you're trying to use `require()` with an ESM package:

```
Error [ERR_REQUIRE_ESM]: require() of ES Module not supported
```

**Solution:** Convert to ES Modules or use dynamic import:

```javascript
// Dynamic import (works in CommonJS)
const Cano = await import('cano-koa');
```

### Cannot find module

If imports fail, check:

1. File extensions are correct (`.js`, `.ts`, `.mjs`)
2. `"type": "module"` is in package.json
3. Paths are correct (ESM requires full paths with extensions)

### Mongoose Deprecation Warnings

If you see deprecation warnings about `useNewUrlParser`, remove these options from your database config - they're no longer needed in Mongoose 6+.

## Getting Help

- GitHub Issues: https://github.com/cano-koa/cano-koa/issues
- Documentation: https://github.com/cano-koa/cano-koa#readme
