import { Cube } from 'cano-cube';
import type { CanoInstance } from 'cano-cube';
import passport from 'koa-passport';
import type { Strategy } from 'passport';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Strategy module interface
 */
interface StrategyModule {
  default?: new () => Strategy;
  options?: () => { strategyName?: string };
  [key: string]: unknown;
}

/**
 * Strategy class with optional options method
 */
interface StrategyClass {
  new (): Strategy;
  options?: () => { strategyName?: string };
}

/**
 * Extended Cano instance with passport
 */
interface CanoWithPassport extends CanoInstance {
  passport: typeof passport;
}

/**
 * Cube for configuring and loading Passport.js authentication in the Cano app.
 *
 * Strategies are loaded from the `api/strategies` directory and registered with Passport.
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import PassportCube from 'cano-cube-passport';
 *
 * const cano = new Cano();
 * cano.use(PassportCube);
 * await cano.start();
 *
 * // api/strategies/LocalStrategy.ts
 * import { Strategy as LocalStrategy } from 'passport-local';
 *
 * class LocalAuth extends LocalStrategy {
 *   static options() {
 *     return { strategyName: 'local' };
 *   }
 *
 *   constructor() {
 *     super({ usernameField: 'email' }, async (email, password, done) => {
 *       // Authentication logic
 *     });
 *   }
 * }
 *
 * export default LocalAuth;
 * ```
 */
export class PassportCube extends Cube {
  /**
   * Prepare phase - initializes passport middleware
   */
  async prepare(): Promise<boolean> {
    this.cano.use(passport.initialize());
    return true;
  }

  /**
   * Up phase - loads all strategies and registers them with passport
   */
  async up(): Promise<void> {
    const strategies = await loadStrategies(this.strategiesPath);

    for (const [, StrategyClass] of Object.entries(strategies)) {
      const options =
        'options' in StrategyClass && typeof StrategyClass.options === 'function' ?
          StrategyClass.options()
        : undefined;

      const strategyInstance = new StrategyClass();

      if (options?.strategyName) {
        passport.use(options.strategyName, strategyInstance);
      } else {
        passport.use(strategyInstance);
      }
    }

    // Expose passport on cano instance
    (this.cano as CanoWithPassport).passport = passport;
  }

  /**
   * Get the path to the strategies directory
   */
  get strategiesPath(): string {
    return join(this.cano.app.paths.api, '/strategies');
  }
}

/**
 * Load all strategy classes from a directory
 */
async function loadStrategies(dirPath: string): Promise<Record<string, StrategyClass>> {
  const strategies: Record<string, StrategyClass> = {};

  if (!existsSync(dirPath)) {
    return strategies;
  }

  const files = readdirSync(dirPath);

  for (const file of files) {
    const filePath = join(dirPath, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      const subStrategies = await loadStrategies(filePath);
      Object.assign(strategies, subStrategies);
      continue;
    }

    const ext = extname(file);
    if (!['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'].includes(ext)) {
      continue;
    }

    const fileName = basename(file, ext);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const imported = (await import(fileUrl)) as StrategyModule;
      const StrategyConstructor = imported.default ?? imported;

      if (typeof StrategyConstructor === 'function') {
        const strategyClass = StrategyConstructor as StrategyClass;
        // Copy options method if it exists
        if ('options' in imported && typeof imported.options === 'function') {
          strategyClass.options = imported.options;
        }
        strategies[fileName] = strategyClass;
      }
    } catch (error) {
      console.error(`Failed to load strategy: ${filePath}`, error);
    }
  }

  return strategies;
}

export { passport };
export default PassportCube;
