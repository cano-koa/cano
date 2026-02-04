import { Cube } from 'cano-cube';
import type { CanoApp } from 'cano-cube';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Service instance type
 */
export type ServiceInstance = Record<string, unknown>;

/**
 * Service module - can be a class, function, or object with default export
 */
interface ServiceModule {
  default?: new () => ServiceInstance | ServiceInstance;
  [key: string]: unknown;
}

/**
 * Cube for loading and registering services in the Cano app.
 *
 * Services are loaded from the `api/services` directory and:
 * - Bound to `cano.app.services`
 * - Exposed as globals for easy access
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import ServicesCube from 'cano-cube-services';
 *
 * const cano = new Cano();
 * cano.use(ServicesCube);
 * await cano.start();
 *
 * // Access services
 * const userService = cano.app.services.UserService;
 * // Or via global
 * const userService = global.UserService;
 * ```
 */
export class ServicesCube extends Cube {
  /**
   * Prepare phase - ensures services object exists on cano.app
   */
  async prepare(): Promise<boolean> {
    if (!this.cano.app.services) {
      this.cano.app.services = {};
    }
    return true;
  }

  /**
   * Up phase - loads all services from the services directory
   */
  async up(): Promise<void> {
    const services = await loadModules(this.servicePath);

    for (const [fileName, service] of Object.entries(services)) {
      (globalThis as Record<string, unknown>)[fileName] = service;
      this.bindToApp('services' as keyof CanoApp, fileName, service);
    }
  }

  /**
   * Get the path to the services directory
   */
  get servicePath(): string {
    return join(this.cano.app.paths.api, '/services');
  }
}

/**
 * Load all modules from a directory using dynamic imports
 */
async function loadModules(dirPath: string): Promise<Record<string, ServiceInstance>> {
  const modules: Record<string, ServiceInstance> = {};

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
      const imported = (await import(fileUrl)) as ServiceModule;
      const Module = imported.default ?? imported;

      // Instantiate if it's a constructor
      if (typeof Module === 'function') {
        modules[fileName] = new (Module as new () => ServiceInstance)();
      } else {
        modules[fileName] = Module as ServiceInstance;
      }
    } catch (error) {
      console.error(`Failed to load service: ${filePath}`, error);
    }
  }

  return modules;
}

export default ServicesCube;
