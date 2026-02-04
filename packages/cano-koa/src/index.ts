import Koa from 'koa';
import type { Middleware, DefaultState, DefaultContext } from 'koa';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { readdirSync, existsSync } from 'node:fs';

// Re-export types from cano-cube for convenience
export type {
  CanoInstance,
  CanoApp as CubeAppType,
  CanoLogger,
  Cube,
} from 'cano-cube';

/**
 * Cube constructor type
 */
export interface CubeConstructor {
  new (cano: Cano, config?: unknown): CubeInstance;
}

/**
 * Cube instance with lifecycle methods
 */
export interface CubeInstance {
  validate(): Promise<boolean>;
  prepare(): Promise<boolean>;
  up(): Promise<void>;
}

/**
 * Web configuration
 */
export interface WebConfig {
  port: number;
  env: string;
}

/**
 * Logger interface
 */
export interface Logger {
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

/**
 * Application paths
 */
export interface AppPaths {
  root: string;
  config: string;
  api: string;
}

/**
 * Application configuration
 */
export interface AppConfig {
  web: WebConfig;
  log: Logger;
  cubes: CubeConstructor[];
  middlewares?: Middleware[];
  [key: string]: unknown;
}

/**
 * Application state
 */
export interface CanoApp {
  paths: AppPaths;
  config: AppConfig;
  controllers?: Record<string, unknown>;
  services?: Record<string, unknown>;
  policies?: Record<string, unknown>;
  models?: Record<string, unknown>;
  routers?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: AppConfig = {
  web: {
    port: Number(process.env.PORT) || 20145,
    env: process.env.NODE_ENV || 'development',
  },
  log: {
    debug: console.log,
    info: console.info,
    warn: console.warn,
    error: console.error,
  },
  cubes: [],
  middlewares: [],
};

/**
 * Signals to listen for graceful shutdown
 */
const SHUTDOWN_SIGNALS: NodeJS.Signals[] = ['SIGINT', 'SIGTERM', 'SIGQUIT'];

/**
 * Cano - A Koa-based microframework with cube architecture.
 *
 * Cano extends Koa to provide a modular plugin system called "cubes"
 * with lifecycle hooks (validate → prepare → up).
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import ControllersCube from 'cano-cube-controllers';
 * import RoutesCube from 'cano-cube-routers';
 *
 * const cano = new Cano(__dirname);
 *
 * // Or configure cubes in config/cubes.js
 * await cano.up();
 * ```
 */
export class Cano extends Koa<DefaultState, DefaultContext> {
  /** Application state and configuration */
  public app: CanoApp;

  /** Logger instance */
  public log: Logger;

  /** Passport instance (set by passport cube) */
  public passport?: unknown;

  /** Whether config has been loaded */
  private configLoaded: boolean = false;

  /**
   * Create a new Cano instance
   * @param rootPath - Root path of the application
   */
  constructor(rootPath: string) {
    super();

    const paths = buildPaths(rootPath);

    this.app = {
      paths,
      config: { ...DEFAULT_CONFIG },
    };

    this.log = DEFAULT_CONFIG.log;
  }

  /**
   * Start the Cano application.
   *
   * This method:
   * 1. Loads configuration asynchronously
   * 2. Sets up shutdown signal handlers
   * 3. Instantiates all configured cubes
   * 4. Loads middlewares
   * 5. Executes cube lifecycle (validate → prepare → up)
   * 6. Starts listening on the configured port
   *
   * @returns Promise resolving to the HTTP server
   */
  async up(): Promise<Server> {
    // Load configuration asynchronously if not already loaded
    if (!this.configLoaded) {
      const config = await buildConfigAsync(this.app.paths.config);
      this.app.config = config;
      this.log = config.log;
      this.configLoaded = true;
    }

    listenForShutdownEvents();

    const cubes = instantiateCubes(this, this.app.config.cubes);

    // Expose cano globally for convenience
    (globalThis as Record<string, unknown>).cano = this;

    loadMiddlewares(this);

    await initCubesLifeCycle(cubes);

    const { port } = this.app.config.web;
    this.log.info('Ready for listen events on port', port, ':)');

    return this.listen(port);
  }
}

/**
 * Build application paths from root
 */
function buildPaths(root: string): AppPaths {
  return {
    root,
    config: join(root, '/config'),
    api: join(root, '/api'),
  };
}

/**
 * Build configuration from config directory (async version using dynamic import)
 */
async function buildConfigAsync(configPath: string): Promise<AppConfig> {
  const config: AppConfig = { ...DEFAULT_CONFIG };

  if (!existsSync(configPath)) {
    return config;
  }

  // Load all config files using dynamic import
  const files = readdirSync(configPath);

  for (const file of files) {
    if (!file.endsWith('.js') && !file.endsWith('.mjs') && !file.endsWith('.ts')) {
      continue;
    }

    const configName = file.replace(/\.(js|mjs|ts)$/, '');
    const filePath = join(configPath, file);

    try {
      // Use dynamic import for ESM compatibility
      const configModule = await import(filePath);
      const value = configModule.default ?? configModule;

      Object.defineProperty(config, configName, {
        value,
        writable: false,
        enumerable: true,
      });
    } catch (error) {
      console.warn(`Failed to load config file: ${filePath}`, error);
    }
  }

  return config;
}

/**
 * Load and apply middlewares from configuration
 */
function loadMiddlewares(cano: Cano): void {
  const { middlewares } = cano.app.config;

  if (middlewares && Array.isArray(middlewares) && middlewares.length > 0) {
    for (const middleware of middlewares) {
      cano.use(middleware);
    }
  }
}

/**
 * Set up handlers for graceful shutdown signals
 */
function listenForShutdownEvents(): void {
  for (const signal of SHUTDOWN_SIGNALS) {
    process.on(signal, () => {
      process.exit(0);
    });
  }
}

/**
 * Instantiate all cube classes
 */
function instantiateCubes(cano: Cano, cubes: CubeConstructor[] = []): CubeInstance[] {
  return cubes.map((CubeClass) => new CubeClass(cano));
}

/**
 * Execute the lifecycle of all cubes sequentially
 * (sequential execution ensures proper dependency order)
 */
async function initCubesLifeCycle(cubes: CubeInstance[]): Promise<void> {
  for (const cube of cubes) {
    await runCubeLifeCycle(cube);
  }
}

/**
 * Run the lifecycle of a single cube
 */
async function runCubeLifeCycle(cube: CubeInstance): Promise<void> {
  await cube.validate();
  await cube.prepare();
  await cube.up();
}

export default Cano;
