import { Cube } from 'cano-cube';
import type { CanoApp } from 'cano-cube';
import Router from '@koa/router';
import type Koa from 'koa';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Router configuration options
 */
export interface RoutersCubeConfig {
  /** Main path prefix for all routes (e.g., '/api') */
  mainPath?: string;
}

/**
 * Router module type - can export a Router instance or have a default export
 */
interface RouterModule {
  default?: Router;
  routes?: () => Koa.Middleware;
  [key: string]: unknown;
}

/**
 * Cube for loading and registering routers in the Cano app.
 *
 * Routers are loaded from the `api/routers` directory and:
 * - Bound to `cano.app.routers`
 * - Combined into a single router and registered as middleware
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import RoutersCube from 'cano-cube-routers';
 *
 * const cano = new Cano();
 * cano.use(RoutersCube, { mainPath: '/api' });
 * await cano.start();
 *
 * // api/routers/users.ts
 * import Router from '@koa/router';
 *
 * const router = new Router();
 * router.get('/users', (ctx) => {
 *   ctx.body = { users: [] };
 * });
 *
 * export default router;
 * ```
 */
export class RoutersCube extends Cube {
  private config?: RoutersCubeConfig;

  /**
   * Create a new RoutersCube instance
   * @param cano - Cano instance
   * @param config - Optional configuration
   */
  constructor(cano: ConstructorParameters<typeof Cube>[0], config?: RoutersCubeConfig) {
    super(cano);
    this.config = config;
  }

  /**
   * Prepare phase - ensures routers object exists on cano.app
   */
  async prepare(): Promise<boolean> {
    if (!this.cano.app.routers) {
      this.cano.app.routers = {};
    }
    return true;
  }

  /**
   * Up phase - loads all routers and binds them as middleware
   */
  async up(): Promise<void> {
    const routers = await loadRouters(this.routerPath);
    const groupRouter = new Router();

    for (const [fileName, router] of Object.entries(routers)) {
      this.bindToApp('routers' as keyof CanoApp, fileName, router);
      if (router?.routes) {
        groupRouter.use(router.routes());
      }
    }

    this.bindRoutersToCano(groupRouter);
  }

  /**
   * Bind the combined router to Cano as middleware
   */
  private bindRoutersToCano(groupRouter: Router): void {
    const mainRouter =
      this.config?.mainPath ?
        new Router().use(this.config.mainPath, groupRouter.routes())
      : groupRouter;

    // Cast to Koa.Middleware as router middleware is compatible at runtime
    this.bindToCano(mainRouter.routes() as Koa.Middleware);
    this.bindToCano(mainRouter.allowedMethods() as Koa.Middleware);
  }

  /**
   * Get the path to the routers directory
   */
  get routerPath(): string {
    return join(this.cano.app.paths.api, '/routers');
  }
}

/**
 * Load all routers from a directory
 */
async function loadRouters(dirPath: string): Promise<Record<string, Router>> {
  const routers: Record<string, Router> = {};

  if (!existsSync(dirPath)) {
    return routers;
  }

  const files = readdirSync(dirPath);

  for (const file of files) {
    const filePath = join(dirPath, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      const subRouters = await loadRouters(filePath);
      Object.assign(routers, subRouters);
      continue;
    }

    const ext = extname(file);
    if (!['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'].includes(ext)) {
      continue;
    }

    const fileName = basename(file, ext);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const imported = (await import(fileUrl)) as RouterModule;
      const router = imported.default ?? imported;

      if (router && typeof router.routes === 'function') {
        routers[fileName] = router as Router;
      }
    } catch (error) {
      console.error(`Failed to load router: ${filePath}`, error);
    }
  }

  return routers;
}

export { Router };
export default RoutersCube;
