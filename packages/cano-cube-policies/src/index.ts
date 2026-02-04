import { Cube } from 'cano-cube';
import type { CanoApp } from 'cano-cube';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Policy instance type
 */
export type PolicyInstance = Record<string, unknown>;

/**
 * Policy module - can be a class, function, or object with default export
 */
interface PolicyModule {
  default?: new () => PolicyInstance | PolicyInstance;
  [key: string]: unknown;
}

/**
 * Cube for loading and registering policies in the Cano app.
 *
 * Policies are loaded from the `api/policies` directory and:
 * - Bound to `cano.app.policies`
 * - Exposed as globals for easy access
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import PoliciesCube from 'cano-cube-policies';
 *
 * const cano = new Cano();
 * cano.use(PoliciesCube);
 * await cano.start();
 *
 * // Access policies
 * const authPolicy = cano.app.policies.AuthPolicy;
 * // Or via global
 * const authPolicy = global.AuthPolicy;
 * ```
 */
export class PoliciesCube extends Cube {
  /**
   * Prepare phase - ensures policies object exists on cano.app
   */
  async prepare(): Promise<boolean> {
    if (!this.cano.app.policies) {
      this.cano.app.policies = {};
    }
    return true;
  }

  /**
   * Up phase - loads all policies from the policies directory
   */
  async up(): Promise<void> {
    const policies = await loadModules(this.policyPath);

    for (const [fileName, policy] of Object.entries(policies)) {
      (globalThis as Record<string, unknown>)[fileName] = policy;
      this.bindToApp('policies' as keyof CanoApp, fileName, policy);
    }
  }

  /**
   * Get the path to the policies directory
   */
  get policyPath(): string {
    return join(this.cano.app.paths.api, '/policies');
  }
}

/**
 * Load all modules from a directory using dynamic imports
 */
async function loadModules(dirPath: string): Promise<Record<string, PolicyInstance>> {
  const modules: Record<string, PolicyInstance> = {};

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
      const imported = (await import(fileUrl)) as PolicyModule;
      const Module = imported.default ?? imported;

      // Instantiate if it's a constructor
      if (typeof Module === 'function') {
        modules[fileName] = new (Module as new () => PolicyInstance)();
      } else {
        modules[fileName] = Module as PolicyInstance;
      }
    } catch (error) {
      console.error(`Failed to load policy: ${filePath}`, error);
    }
  }

  return modules;
}

export default PoliciesCube;
