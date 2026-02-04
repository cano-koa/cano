# Resumen Técnico: Migración Cano Framework v2.0

> Fecha: 2026-02-04
> Autor: Claude (asistido por Ernesto Rojas)

---

## 1. Objetivo

Migrar el framework cano-koa (11 paquetes npm distribuidos en repos separados) a una arquitectura moderna con:

- Node.js 18+ (breaking change desde Node 10/12)
- ES Modules (`import`/`export`) reemplazando CommonJS
- TypeScript completo con generación de `.d.ts`
- Monorepo con pnpm workspaces
- CI/CD con GitHub Actions
- Versionado semántico con Changesets

---

## 2. Arquitectura del Monorepo

### Estructura Final

```
cano-koa/
├── .github/
│   └── workflows/
│       ├── ci.yml                 # CI: test, lint, build en Node 18/20/22
│       └── release.yml            # Release automático con Changesets
├── .changeset/
│   ├── config.json                # Configuración Changesets
│   └── initial-release.md         # Primer changeset
├── packages/
│   ├── cano-koa/                  # Framework principal
│   ├── cano-cube/                 # Clase base Cube
│   ├── cano-cube-controllers/     # Loader de controllers
│   ├── cano-cube-services/        # Loader de services
│   ├── cano-cube-policies/        # Loader de policies
│   ├── cano-cube-routers/         # Loader de routers
│   ├── cano-cube-passport/        # Integración Passport.js
│   ├── cano-cube-mongoose/        # Loader de modelos Mongoose
│   ├── cano-cube-error/           # Manejo de errores
│   └── mongoose-model-class/      # Modelos Mongoose con clases ES6
├── package.json                   # Root package (workspaces)
├── pnpm-workspace.yaml            # Configuración pnpm
├── tsconfig.base.json             # TypeScript base compartido
├── vitest.config.ts               # Configuración de tests
├── eslint.config.js               # ESLint flat config
├── README.md
├── MIGRATION.md
├── CHANGELOG.md
└── TECHNICAL-SUMMARY.md           # Este archivo
```

### Configuración Root

**package.json:**
```json
{
  "name": "cano-koa-monorepo",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@9.0.0",
  "engines": { "node": ">=18.0.0", "pnpm": ">=9.0.0" },
  "scripts": {
    "build": "pnpm -r build",
    "test": "vitest run",
    "typecheck": "pnpm -r typecheck",
    "lint": "eslint packages/*/src",
    "release": "pnpm build && changeset publish"
  }
}
```

**pnpm-workspace.yaml:**
```yaml
packages:
  - 'packages/*'
```

**tsconfig.base.json:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "declaration": true,
    "declarationMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "verbatimModuleSyntax": true
  }
}
```

---

## 3. Paquetes Migrados

### 3.1 cano-cube (v2.0.0)

**Propósito:** Clase base abstracta para todos los "cubos" (plugins).

**Cambios:**
- Convertido a TypeScript con interfaces exportadas
- Lifecycle methods ahora son `async` (sin callbacks)
- Tipos exportados: `Cube`, `CanoInstance`, `CanoApp`, `CanoLogger`

**API:**
```typescript
export abstract class Cube {
  protected cano: CanoInstance;

  constructor(cano: CanoInstance);

  async validate(): Promise<boolean>;
  async prepare(): Promise<boolean>;
  abstract up(): Promise<void>;

  protected bindToApp<T>(base: keyof CanoApp, name: string, value: T): void;
  protected bindToCano(middleware: Koa.Middleware): void;
}
```

### 3.2 cano-koa (v2.0.0)

**Propósito:** Framework principal que extiende Koa.

**Cambios:**
- Extiende `Koa` directamente con tipos correctos
- Carga de configuración síncrona con `require()` (necesario en constructor)
- Expone `globalThis.cano` para acceso global
- Re-exporta tipos de `cano-cube`

**API:**
```typescript
export class Cano extends Koa {
  app: CanoApp;
  log: Logger;
  passport?: unknown;

  constructor(rootPath: string);
  async up(): Promise<Server>;
}
```

### 3.3 cano-cube-controllers (v2.0.0)

**Propósito:** Carga controllers desde `api/controllers/`.

**Cambios:**
- Reemplaza `require-all` con `import()` dinámico nativo
- Soporta archivos `.js`, `.mjs`, `.ts`
- Recursivo en subdirectorios

**Comportamiento:**
```
api/controllers/
├── UserController.ts    → global.UserController + cano.app.controllers.UserController
└── admin/
    └── AdminController.ts → global.AdminController + cano.app.controllers.AdminController
```

### 3.4 cano-cube-services (v2.0.0)

**Propósito:** Carga services desde `api/services/`.

**Cambios:** Idéntico a controllers, diferente directorio.

### 3.5 cano-cube-policies (v2.0.0)

**Propósito:** Carga policies (middlewares de autorización) desde `api/policies/`.

**Cambios:** Idéntico a controllers, diferente directorio.

### 3.6 cano-cube-routers (v2.0.0)

**Propósito:** Carga routers y los registra como middleware de Koa.

**Cambios:**
- **BREAKING:** Migrado de `koa-router` a `@koa/router`
- Soporta configuración `mainPath` para prefijo global
- Combina todos los routers en uno antes de registrar

**Uso:**
```typescript
// config/cubes.ts
import RoutersCube from 'cano-cube-routers';
export default [RoutersCube];

// O con prefijo
new RoutersCube(cano, { mainPath: '/api/v1' });
```

### 3.7 cano-cube-passport (v2.0.0)

**Propósito:** Integración con Passport.js para autenticación.

**Cambios:**
- Actualizado a `koa-passport@6`
- Carga estrategias desde `api/strategies/`
- Soporta método estático `options()` para nombrar estrategias

**Uso:**
```typescript
// api/strategies/LocalStrategy.ts
import { Strategy as LocalStrategy } from 'passport-local';

class LocalAuth extends LocalStrategy {
  static options() {
    return { strategyName: 'local' };
  }

  constructor() {
    super({ usernameField: 'email' }, async (email, password, done) => {
      // ...
    });
  }
}

export default LocalAuth;
```

### 3.8 cano-cube-mongoose (v3.0.0)

**Propósito:** Carga modelos Mongoose desde `api/models/`.

**Cambios:**
- Soporta múltiples stores/conexiones
- **BREAKING:** Eliminadas opciones deprecadas de Mongoose 6+:
  - `useNewUrlParser` (ya no necesaria)
  - `useCreateIndex` (ya no necesaria)
  - `useUnifiedTopology` (ya no necesaria)
  - `poolSize` → `maxPoolSize`
- Lee configuración de `config/database.js`

**Configuración:**
```typescript
// config/database.ts
export default {
  stores: {
    mongo: {
      adapter: 'mongoose',
      connection: { uri: 'mongodb://localhost/mydb' },
      options: { maxPoolSize: 10 }
    },
    analytics: {
      adapter: 'mongoose',
      connection: { uri: 'mongodb://localhost/analytics' }
    }
  },
  storeDefault: 'mongo'
};
```

### 3.9 cano-cube-error (v3.0.0)

**Propósito:** Sistema de errores estructurados con códigos y HTTP status.

**Cambios:**
- `CanoError` ahora es una clase ES6 que extiende `Error`
- Soporta creación de clases de error personalizadas desde `api/errors/`
- Método `handler()` estático para wrapping de errores

**Uso:**
```typescript
// api/errors/UserError.ts
export default {
  opts: {
    className: 'UserError',
    unknownError: { status: 500, description: 'Unknown user error' }
  },
  notFound: { status: 404, description: 'User not found' },
  invalidEmail: { status: 400, description: 'Invalid email format' }
};

// En código
throw new UserError('notFound', 'User 123 not found');
throw new UserError('invalidEmail', error, { email: 'bad@' });
```

### 3.10 mongoose-model-class (v3.0.0)

**Propósito:** Definir modelos Mongoose usando clases ES6.

**Cambios:**
- **BREAKING:** Hooks renombrados:
  - `beforeRemove()` → `beforeDelete()` (usa `deleteOne` middleware)
  - `afterRemove()` → `afterDelete()`
- Hooks ahora son `async` (sin `next()` callback)
- Generics para tipado de documentos
- Métodos estáticos: `adapter`, `Schema`, `types`, `parseObjectId()`

**Uso:**
```typescript
import { MongooseModelClass } from 'mongoose-model-class';
import type { Document, HydratedDocument } from 'mongoose';

interface UserDocument extends Document {
  name: string;
  email: string;
  password: string;
}

class User extends MongooseModelClass<UserDocument> {
  schema() {
    return {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      password: { type: String, required: true },
    };
  }

  options() {
    return { timestamps: true };
  }

  config(schema) {
    schema.index({ email: 1 });
  }

  // Instance method
  getDisplayName() {
    return this.name.toUpperCase();
  }

  // Static method
  static async findByEmail(email: string) {
    return this.findOne({ email });
  }

  // Virtual
  get initials() {
    return this.name.split(' ').map(n => n[0]).join('');
  }

  // Lifecycle hook (async, no next())
  async beforeSave(doc: HydratedDocument<UserDocument>) {
    if (doc.isModified('password')) {
      doc.password = await hashPassword(doc.password);
    }
  }

  async beforeDelete(doc: HydratedDocument<UserDocument>) {
    console.log(`Deleting user: ${doc.name}`);
  }
}

export default User;
```

---

## 4. Build System

### tsup

Cada paquete usa `tsup` para generar:
- `dist/index.js` - ES Module
- `dist/index.cjs` - CommonJS (compatibilidad)
- `dist/index.d.ts` - TypeScript definitions
- `dist/index.d.cts` - CJS TypeScript definitions
- Source maps

**tsup.config.ts típico:**
```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  minify: false,
  treeshake: true,
  external: ['koa', 'mongoose', 'cano-cube'],
});
```

### Package Exports

Cada `package.json` usa exports condicionales:
```json
{
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  },
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts"
}
```

---

## 5. Testing

### Vitest

**vitest.config.ts:**
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/*/tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
```

### Tests Implementados

- `packages/cano-cube/tests/cube.test.ts` - 7 tests (pasan)
- `packages/mongoose-model-class/tests/model-class.test.ts` - 10 tests (requiere MongoDB)

---

## 6. CI/CD

### GitHub Actions

**.github/workflows/ci.yml:**
- Trigger: push/PR a main
- Matrix: Node 18, 20, 22
- Jobs: install → build → lint → typecheck → test
- Service: MongoDB para tests de mongoose

**.github/workflows/release.yml:**
- Trigger: push a main
- Usa Changesets para versionar
- Publica automáticamente a npm

---

## 7. Dependencias Actualizadas

| Dependencia | v1.x | v2.0 |
|-------------|------|------|
| Node.js | 10/12/14 | 18+ |
| koa | 2.5.1 | 3.0.0 |
| koa-router | 7.4.0 | @koa/router 14.0.0 |
| koa-passport | 4.1.0 | 6.0.0 |
| mongoose | 5.x | 6/7/8/9 |
| lodash | 4.17.x | Eliminado (nativo) |
| require-all | 2.x/3.x | Eliminado (import dinámico) |
| mocha | 5.x | vitest 1.x |

---

## 8. Breaking Changes Resumidos

1. **Node.js 18+** - Versiones anteriores no soportadas
2. **ES Modules** - `require()` → `import`
3. **@koa/router** - Cambio de paquete de router
4. **Hooks Mongoose** - `beforeRemove` → `beforeDelete`
5. **Async Hooks** - Sin callbacks `next()`
6. **Opciones Mongoose** - Eliminadas opciones deprecadas

---

## 9. Comandos de Desarrollo

```bash
# Clonar e instalar
git clone https://github.com/cano-koa/cano-koa.git
cd cano-koa
pnpm install

# Desarrollo
pnpm build           # Build todos los paquetes
pnpm test            # Correr tests
pnpm typecheck       # Verificar tipos
pnpm lint            # Linting

# Release
pnpm changeset       # Crear changeset
pnpm changeset version  # Aplicar versiones
pnpm publish -r      # Publicar a npm
```

---

## 10. Próximos Pasos

1. **Publicar a npm** - Los paquetes están listos para publicar
2. **Migrar aureolab.crm.backend** - Actualizar al nuevo framework
3. **Agregar más tests** - Cobertura actual es básica
4. **Documentación API** - Generar con TypeDoc
5. **Ejemplos** - Crear proyecto ejemplo en `examples/`

---

## 11. Archivos de Referencia

| Archivo | Propósito |
|---------|-----------|
| `README.md` | Documentación general |
| `MIGRATION.md` | Guía de migración v1→v2 |
| `CHANGELOG.md` | Historial de cambios |
| `TECHNICAL-SUMMARY.md` | Este documento |
| `/home/ernestorojas/projects/aureolab/cxup/CONTEXT.md` | Contexto del proyecto CXUP |
