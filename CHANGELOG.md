# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2024-02-04

### Added

- Full TypeScript support with type definitions for all packages
- ES Modules support (`import`/`export`)
- Monorepo structure with pnpm workspaces
- GitHub Actions CI/CD workflows
- Changesets for version management
- Vitest for testing

### Changed

- **BREAKING**: Minimum Node.js version is now 18+
- **BREAKING**: All packages now use ES Modules
- **BREAKING**: `koa-router` replaced with `@koa/router`
- **BREAKING**: Mongoose hooks renamed from `beforeRemove`/`afterRemove` to `beforeDelete`/`afterDelete`
- Updated Koa to v3.0
- Updated Mongoose support to v6/7/8/9
- Replaced Mocha with Vitest for testing
- Replaced lodash with native JavaScript methods
- Removed `require-all` in favor of native dynamic imports

### Removed

- CommonJS-only support (CJS builds still provided for compatibility)
- Deprecated Mongoose connection options (`useNewUrlParser`, `useCreateIndex`, etc.)
- Lodash dependency
- Mocha/Chai test dependencies

### Security

- Updated all dependencies to latest versions
- Removed packages with known vulnerabilities

## Package Versions

| Package | Version |
|---------|---------|
| cano-koa | 2.0.0 |
| cano-cube | 2.0.0 |
| cano-cube-controllers | 2.0.0 |
| cano-cube-services | 2.0.0 |
| cano-cube-policies | 2.0.0 |
| cano-cube-routers | 2.0.0 |
| cano-cube-passport | 2.0.0 |
| cano-cube-error | 3.0.0 |
| cano-cube-mongoose | 3.0.0 |
| mongoose-model-class | 3.0.0 |

---

## [1.x] - Legacy

For changes in version 1.x, see the individual package repositories:
- https://github.com/cano-koa/cano-koa
- https://github.com/cano-koa/cano-cube
- https://github.com/cano-koa/mongoose-model-class
