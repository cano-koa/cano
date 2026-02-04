# cano-cube

Abstract base class for creating Cano framework cubes (plugins/modules).

## Installation

```bash
npm install cano-cube
# or
pnpm add cano-cube
```

## Usage

```typescript
import { Cube, type CanoInstance } from 'cano-cube';

class MyCube extends Cube {
  async prepare(): Promise<boolean> {
    // Initialize containers
    if (!this.cano.app.myResource) {
      this.cano.app.myResource = {};
    }
    return true;
  }

  async up(): Promise<void> {
    // Main logic
    this.bindToApp('myResource', 'item', { data: 'value' });
  }
}

export default MyCube;
```

## Lifecycle

All cubes follow a 3-step lifecycle:

1. **validate()** - Validate requirements (database connections, etc.)
2. **prepare()** - Set up data structures and containers
3. **up()** - Execute main logic (required to implement)

## API

### `constructor(cano: CanoInstance)`

Creates a new cube instance. Requires a Cano application instance.

### `validate(): Promise<boolean>`

Override to add validation logic. Returns `true` by default.

### `prepare(): Promise<boolean>`

Override to add preparation logic. Returns `true` by default.

### `up(): Promise<void>`

**Required.** Implement your main cube logic here.

### `bindToApp(base, name, value)`

Binds a value to `cano.app[base][name]`.

### `bindToCano(middleware)`

Adds a Koa middleware to the application.

## Types

```typescript
import type { CanoInstance, CanoApp, CanoLogger } from 'cano-cube';
```

## License

MIT
