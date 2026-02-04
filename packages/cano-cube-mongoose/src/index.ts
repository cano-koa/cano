import { Cube } from 'cano-cube';
import mongoose from 'mongoose';
import type { Connection, ConnectOptions, Model } from 'mongoose';
import type { MongooseModelClass } from 'mongoose-model-class';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Database store configuration
 */
export interface StoreConfig {
  adapter: 'mongoose' | string;
  connection: {
    uri: string;
  };
  options?: ConnectOptions;
}

/**
 * Database configuration
 */
export interface DatabaseConfig {
  stores: Record<string, StoreConfig>;
  storeDefault: string;
}

/**
 * Model class interface - must extend MongooseModelClass
 */
interface ModelClass extends MongooseModelClass {
  store?: string;
}

/**
 * Model module type
 */
interface ModelModule {
  default?: new () => ModelClass;
  [key: string]: unknown;
}

/**
 * Default database configuration
 */
const DEFAULT_DB_CONFIG: DatabaseConfig = {
  stores: {
    mongo: {
      connection: { uri: 'mongodb://localhost/test' },
      adapter: 'mongoose',
      options: {},
    },
  },
  storeDefault: 'mongo',
};

/**
 * Cube for loading and registering Mongoose models in the Cano app.
 *
 * Models are loaded from the `api/models` directory and connected to stores
 * defined in `config/database.js`.
 *
 * @example
 * ```typescript
 * import Cano from 'cano-koa';
 * import MongooseCube from 'cano-cube-mongoose';
 *
 * const cano = new Cano();
 * cano.use(MongooseCube);
 * await cano.start();
 *
 * // config/database.js
 * export default {
 *   stores: {
 *     mongo: {
 *       adapter: 'mongoose',
 *       connection: { uri: 'mongodb://localhost/mydb' },
 *       options: { maxPoolSize: 10 }
 *     }
 *   },
 *   storeDefault: 'mongo'
 * };
 *
 * // api/models/User.ts
 * import { MongooseModelClass } from 'mongoose-model-class';
 *
 * class User extends MongooseModelClass<UserDocument> {
 *   static store = 'mongo'; // Optional: specify store
 *
 *   schema() {
 *     return {
 *       name: { type: String, required: true },
 *       email: { type: String, required: true }
 *     };
 *   }
 * }
 *
 * export default User;
 * ```
 */
export class MongooseCube extends Cube {
  private connections: Map<string, Connection> = new Map();

  /**
   * Prepare phase - ensures models object exists on cano.app
   */
  async prepare(): Promise<boolean> {
    if (!this.cano.app.models) {
      this.cano.app.models = {};
    }
    return true;
  }

  /**
   * Up phase - loads models and connects them to configured stores
   */
  async up(): Promise<void> {
    const modelsPath = join(this.cano.app.paths.api, '/models');
    const models = await loadModelClasses(modelsPath);
    const dbConfig = await loadDatabaseConfig(this.cano.app.paths.config);

    const { stores, storeDefault } = dbConfig;

    for (const [storeName, storeConfig] of Object.entries(stores)) {
      if (storeConfig.adapter !== 'mongoose') {
        continue;
      }

      const storeModels = getModelsForStore(storeName, storeDefault, models);
      if (Object.keys(storeModels).length === 0) {
        continue;
      }

      const connection = await this.getConnection(storeName, storeConfig);

      for (const [modelName, modelInstance] of Object.entries(storeModels)) {
        const builtModel = modelInstance.build(connection, modelName);
        this.cano.app.models![modelName] = builtModel;

        // Expose model globally
        Object.defineProperty(globalThis, modelName, {
          writable: false,
          configurable: true,
          value: builtModel,
        });
      }
    }
  }

  /**
   * Get or create a connection for a store
   */
  private async getConnection(storeName: string, config: StoreConfig): Promise<Connection> {
    if (this.connections.has(storeName)) {
      return this.connections.get(storeName)!;
    }

    const { uri } = config.connection;
    const options = config.options ?? {};

    const connection = mongoose.createConnection(uri, options);
    this.connections.set(storeName, connection);

    return connection;
  }
}

/**
 * Load all model classes from a directory
 */
async function loadModelClasses(dirPath: string): Promise<Record<string, ModelClass>> {
  const models: Record<string, ModelClass> = {};

  if (!existsSync(dirPath)) {
    return models;
  }

  const files = readdirSync(dirPath);

  for (const file of files) {
    const filePath = join(dirPath, file);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      const subModels = await loadModelClasses(filePath);
      Object.assign(models, subModels);
      continue;
    }

    const ext = extname(file);
    if (!['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'].includes(ext)) {
      continue;
    }

    const fileName = basename(file, ext);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const imported = (await import(fileUrl)) as ModelModule;
      const ModelConstructor = imported.default ?? imported;

      if (typeof ModelConstructor === 'function') {
        const instance = new ModelConstructor();
        // Copy store from static property if exists
        if ('store' in ModelConstructor) {
          instance.store = (ModelConstructor as unknown as { store: string }).store;
        }
        models[fileName] = instance;
      }
    } catch (error) {
      console.error(`Failed to load model: ${filePath}`, error);
    }
  }

  return models;
}

/**
 * Load database configuration
 */
async function loadDatabaseConfig(configPath: string): Promise<DatabaseConfig> {
  const configFile = join(configPath, '/database.js');
  const configFileMjs = join(configPath, '/database.mjs');
  const configFileTs = join(configPath, '/database.ts');

  let configPath2Use: string | null = null;

  if (existsSync(configFile)) {
    configPath2Use = configFile;
  } else if (existsSync(configFileMjs)) {
    configPath2Use = configFileMjs;
  } else if (existsSync(configFileTs)) {
    configPath2Use = configFileTs;
  }

  if (!configPath2Use) {
    return DEFAULT_DB_CONFIG;
  }

  try {
    const fileUrl = pathToFileURL(configPath2Use).href;
    const imported = await import(fileUrl);
    return { ...DEFAULT_DB_CONFIG, ...imported.default };
  } catch {
    return DEFAULT_DB_CONFIG;
  }
}

/**
 * Get models that belong to a specific store
 */
function getModelsForStore(
  storeName: string,
  storeDefault: string,
  models: Record<string, ModelClass>
): Record<string, ModelClass> {
  const storeModels: Record<string, ModelClass> = {};

  for (const [modelName, model] of Object.entries(models)) {
    const modelStore = model.store ?? storeDefault;
    if (modelStore === storeName) {
      storeModels[modelName] = model;
    }
  }

  return storeModels;
}

// Re-export mongoose for convenience
export { mongoose };
export type { Connection, Model };
export default MongooseCube;
