import type Koa from 'koa';

/**
 * Application paths configuration
 */
export interface CanoAppPaths {
  config: string;
  api: string;
  root: string;
}

/**
 * Application state container
 */
export interface CanoApp {
  paths: CanoAppPaths;
  config: Record<string, unknown>;
  controllers?: Record<string, unknown>;
  services?: Record<string, unknown>;
  policies?: Record<string, unknown>;
  routers?: Record<string, unknown>;
  models?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Logger interface
 */
export interface CanoLogger {
  debug: typeof console.log;
  info: typeof console.info;
  warn: typeof console.warn;
  error: typeof console.error;
}

/**
 * Cano instance interface extending Koa
 */
export interface CanoInstance extends Koa {
  app: CanoApp;
  log: CanoLogger;
  passport?: unknown;
}

/**
 * Cube is an abstract class for adding any extra functionality to Cano.
 *
 * A Cube class is like a sugar cube that you add to your coffee to give it more taste.
 * All Cubes have a lifecycle consisting of 3 steps: validate -> prepare -> up
 *
 * @example
 * ```typescript
 * import { Cube, type CanoInstance } from 'cano-cube';
 *
 * class MyCube extends Cube {
 *   async prepare(): Promise<boolean> {
 *     if (!this.cano.app.myResource) {
 *       this.cano.app.myResource = {};
 *     }
 *     return true;
 *   }
 *
 *   async up(): Promise<void> {
 *     // Main logic here
 *     this.bindToApp('myResource', 'item', { data: 'value' });
 *   }
 * }
 * ```
 *
 * @author Antonio Mejias
 * @author Ernesto Rojas
 */
export abstract class Cube {
  protected cano: CanoInstance;

  /**
   * Creates a new Cube instance
   * @param cano - The Cano application instance
   * @throws Error if cano instance is not provided
   */
  constructor(cano: CanoInstance) {
    if (!cano) {
      throw new Error('You must provide an instance of Cano to create a new Cube');
    }
    this.cano = cano;
  }

  /**
   * Validates requirements before initialization.
   *
   * Use this method to validate things like database connections or
   * other dependencies that are necessary for the cube to work.
   *
   * @returns Promise resolving to true if validation passes
   */
  async validate(): Promise<boolean> {
    return true;
  }

  /**
   * Prepares the cube before startup.
   *
   * Use this method to set up data structures, initialize containers,
   * or perform any preparation work before the main logic runs.
   *
   * @returns Promise resolving to true when preparation is complete
   */
  async prepare(): Promise<boolean> {
    return true;
  }

  /**
   * Main startup logic for the cube.
   *
   * This method must be implemented by all child classes.
   * It's where the main functionality of the cube should be placed.
   *
   * @throws Error if not implemented by child class
   */
  abstract up(): Promise<void>;

  /**
   * Binds a value to the Cano app container.
   *
   * @param base - The base key in cano.app (e.g., 'controllers', 'services')
   * @param name - The name to use for the value
   * @param value - The value to bind
   *
   * @example
   * ```typescript
   * this.bindToApp('controllers', 'UserController', userControllerInstance);
   * // Accessible as: cano.app.controllers.UserController
   * ```
   */
  protected bindToApp<T>(base: keyof CanoApp, name: string, value: T): void {
    const target = this.cano.app[base] as Record<string, T> | undefined;
    if (target && typeof target === 'object') {
      target[name] = value;
    }
  }

  /**
   * Binds a Koa middleware to the Cano application.
   *
   * @param middleware - The Koa middleware function to add
   *
   * @example
   * ```typescript
   * this.bindToCano(async (ctx, next) => {
   *   console.log('Request received');
   *   await next();
   * });
   * ```
   */
  protected bindToCano(middleware: Koa.Middleware): void {
    this.cano.use(middleware);
  }
}

export default Cube;
