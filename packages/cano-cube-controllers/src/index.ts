import { Cube } from 'cano-cube';
import type { CanoApp } from 'cano-cube';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Controller instance type
 */
export type ControllerInstance = Record<string, unknown>;

/**
 * Controller module - can be a class, function, or object with default export
 */
interface ControllerModule {
  default?: new () => ControllerInstance | ControllerInstance;
  [key: string]: unknown;
}

/**
 * Cube for loading and registering controllers in the Cano app.
 *
 * Controllers are loaded from the `api/controllers` directory and:
 * - Bound to `cano.app.controllers`
 * - Exposed as globals for easy access
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import ControllersCube from 'cano-cube-controllers';
 *
 * const cano = new Cano();
 * cano.use(ControllersCube);
 * await cano.start();
 *
 * // Access controllers
 * const userController = cano.app.controllers.UserController;
 * // Or via global
 * const userController = global.UserController;
 * ```
 */
export class ControllersCube extends Cube {
  /**
   * Prepare phase - ensures controllers object exists on cano.app
   */
  async prepare(): Promise<boolean> {
    if (!this.cano.app.controllers) {
      this.cano.app.controllers = {};
    }
    return true;
  }

  /**
   * Up phase - loads all controllers from the controllers directory
   */
  async up(): Promise<void> {
    const controllers = await loadModules(this.controllerPath);

    for (const [fileName, controller] of Object.entries(controllers)) {
      (globalThis as Record<string, unknown>)[fileName] = controller;
      this.bindToApp('controllers' as keyof CanoApp, fileName, controller);
    }
  }

  /**
   * Get the path to the controllers directory
   */
  get controllerPath(): string {
    return join(this.cano.app.paths.api, '/controllers');
  }
}

/**
 * Load all modules from a directory using dynamic imports
 */
async function loadModules(dirPath: string): Promise<Record<string, ControllerInstance>> {
  const modules: Record<string, ControllerInstance> = {};

  if (!existsSync(dirPath)) {
    return modules;
  }

  const files = readdirSync(dirPath);

  for (const file of files) {
    const filePath = join(dirPath, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      // Recursively load subdirectories
      const subModules = await loadModules(filePath);
      Object.assign(modules, subModules);
      continue;
    }

    // Only process JS/TS files
    const ext = extname(file);
    if (!['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'].includes(ext)) {
      continue;
    }

    const fileName = basename(file, ext);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const imported = (await import(fileUrl)) as ControllerModule;
      const Module = imported.default ?? imported;

      // Instantiate if it's a constructor
      if (typeof Module === 'function') {
        modules[fileName] = new (Module as new () => ControllerInstance)();
      } else {
        modules[fileName] = Module as ControllerInstance;
      }
    } catch (error) {
      console.error(`Failed to load controller: ${filePath}`, error);
    }
  }

  return modules;
}

export default ControllersCube;
