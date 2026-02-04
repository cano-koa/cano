import mongoose, { Schema, Model, Connection } from 'mongoose';
import type {
  SchemaDefinition,
  SchemaOptions,
  HydratedDocument,
  CallbackWithoutResultAndOptionalError,
} from 'mongoose';

/**
 * Schema definition type for mongoose models
 */
export type SchemaDefinitionType<T> = SchemaDefinition<T>;

/**
 * Model options extending mongoose SchemaOptions
 */
export type ModelOptions = SchemaOptions;

/**
 * List of reserved method names that should not be copied to schema
 */
const RESERVED_INSTANCE_METHODS = [
  'constructor',
  'schema',
  'options',
  'config',
  'build',
  'beforeSave',
  'afterSave',
  'beforeDelete',
  'afterDelete',
  // Legacy names (kept for compatibility)
  'beforeRemove',
  'afterRemove',
];

const RESERVED_STATIC_METHODS = ['prototype', 'schema', 'length', 'name'];

/**
 * Abstract base class for defining Mongoose models using ES6 classes.
 *
 * Provides a clean, class-based way to define MongoDB models with:
 * - Schema definition via `schema()` method
 * - Lifecycle hooks (beforeSave, afterSave, beforeDelete, afterDelete)
 * - Static methods (defined as static class methods)
 * - Instance methods (defined as class methods)
 * - Virtual properties (defined as getters/setters)
 *
 * @example
 * ```typescript
 * import { MongooseModelClass } from 'mongoose-model-class';
 * import type { Document } from 'mongoose';
 *
 * interface UserDocument extends Document {
 *   name: string;
 *   email: string;
 *   createdAt: Date;
 * }
 *
 * class User extends MongooseModelClass<UserDocument> {
 *   schema() {
 *     return {
 *       name: { type: String, required: true },
 *       email: { type: String, required: true, unique: true },
 *     };
 *   }
 *
 *   options() {
 *     return { timestamps: true };
 *   }
 *
 *   // Instance method
 *   getDisplayName() {
 *     return this.name.toUpperCase();
 *   }
 *
 *   // Static method
 *   static async findByEmail(email: string) {
 *     return this.findOne({ email });
 *   }
 *
 *   // Virtual property
 *   get initials() {
 *     return this.name.split(' ').map(n => n[0]).join('');
 *   }
 *
 *   // Lifecycle hook
 *   async beforeSave(doc: HydratedDocument<UserDocument>) {
 *     doc.email = doc.email.toLowerCase();
 *   }
 * }
 *
 * export default User;
 * ```
 *
 * @typeParam T - The document interface extending mongoose Document
 */
export abstract class MongooseModelClass<T = unknown> {
  /**
   * Define the schema for this model.
   * This method must be implemented by child classes.
   *
   * @returns Schema definition object
   */
  abstract schema(): SchemaDefinitionType<T>;

  /**
   * Define schema options.
   * Override to customize timestamps, collection name, etc.
   *
   * @returns Schema options object
   */
  options(): ModelOptions {
    return {};
  }

  /**
   * Configure the schema after creation.
   * Override to add indexes, plugins, or other schema modifications.
   *
   * @param schema - The mongoose schema instance
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  config(_schema: Schema): void {}

  /**
   * Hook called before saving a document.
   *
   * @param doc - The document being saved
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async beforeSave(_doc: HydratedDocument<T>): Promise<void> {}

  /**
   * Hook called after saving a document.
   *
   * @param doc - The saved document
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async afterSave(_doc: HydratedDocument<T>): Promise<void> {}

  /**
   * Hook called before deleting a document.
   * Note: This uses deleteOne middleware (remove() is deprecated in Mongoose 6+)
   *
   * @param doc - The document being deleted
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async beforeDelete(_doc: HydratedDocument<T>): Promise<void> {}

  /**
   * Hook called after deleting a document.
   *
   * @param doc - The deleted document
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async afterDelete(_doc: HydratedDocument<T>): Promise<void> {}

  /**
   * @deprecated Use beforeDelete instead. remove() is deprecated in Mongoose 6+
   */
  async beforeRemove(doc: HydratedDocument<T>): Promise<void> {
    return this.beforeDelete(doc);
  }

  /**
   * @deprecated Use afterDelete instead. remove() is deprecated in Mongoose 6+
   */
  async afterRemove(doc: HydratedDocument<T>): Promise<void> {
    return this.afterDelete(doc);
  }

  /**
   * Build the mongoose model from this class definition.
   *
   * @param connection - Mongoose connection to use
   * @param name - Model name
   * @returns Mongoose model
   */
  build(connection: Connection, name: string): Model<T> {
    return buildModel<T>(connection, name, this);
  }

  /**
   * Get the mongoose adapter
   */
  static get adapter(): typeof mongoose {
    return mongoose;
  }

  /**
   * Get the Schema class
   */
  static get Schema(): typeof Schema {
    return Schema;
  }

  /**
   * Get Schema.Types for easy access to ObjectId, etc.
   */
  static get types(): typeof Schema.Types {
    return Schema.Types;
  }

  /**
   * Parse and validate an ObjectId string.
   *
   * @param id - String to parse as ObjectId
   * @returns ObjectId instance or null if invalid
   */
  static parseObjectId(id: string): mongoose.Types.ObjectId | null {
    return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : null;
  }
}

/**
 * Build a mongoose model from a MongooseModelClass instance
 */
function buildModel<T>(
  connection: Connection,
  name: string,
  target: MongooseModelClass<T>
): Model<T> {
  const schema = buildSchema<T>(target);
  return connection.model<T>(name, schema);
}

/**
 * Build a mongoose schema from a MongooseModelClass instance
 */
function buildSchema<T>(target: MongooseModelClass<T>): Schema<T> {
  // Cast to unknown first to avoid complex type conflicts
  const schemaDefinition = target.schema() as unknown as Record<string, unknown>;
  const schemaOptions = target.options();

  const schema = new Schema(schemaDefinition, schemaOptions) as Schema<T>;

  setStaticMethods(target, schema);
  setInstanceMethods(target, schema);
  setVirtualMethods(target, schema);
  setLifeCycleCallbacks(target, schema);
  target.config(schema);

  return schema;
}

/**
 * Copy static methods from class to schema
 */
function setStaticMethods<T>(target: MongooseModelClass<T>, schema: Schema<T>): void {
  const constructor = target.constructor as unknown as Record<string, unknown>;
  const properties = Object.getOwnPropertyNames(constructor);

  for (const name of properties) {
    if (RESERVED_STATIC_METHODS.includes(name)) continue;

    const descriptor = Object.getOwnPropertyDescriptor(constructor, name);
    if (descriptor?.value && typeof descriptor.value === 'function') {
      (schema.statics as Record<string, unknown>)[name] = descriptor.value;
    }
  }
}

/**
 * Copy instance methods from class prototype to schema
 */
function setInstanceMethods<T>(target: MongooseModelClass<T>, schema: Schema<T>): void {
  const prototype = target.constructor.prototype as Record<string, unknown>;
  const properties = Object.getOwnPropertyNames(prototype);

  for (const name of properties) {
    if (RESERVED_INSTANCE_METHODS.includes(name)) continue;

    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (!descriptor) continue;

    // Skip getters/setters (they are virtuals)
    if (descriptor.get || descriptor.set) continue;

    // Only copy functions
    if (descriptor.value && typeof descriptor.value === 'function') {
      (schema.methods as Record<string, unknown>)[name] = descriptor.value;
    }
  }
}

/**
 * Copy virtual properties (getters/setters) from class prototype to schema
 */
function setVirtualMethods<T>(target: MongooseModelClass<T>, schema: Schema<T>): void {
  const prototype = target.constructor.prototype as Record<string, unknown>;
  const properties = Object.getOwnPropertyNames(prototype);

  for (const name of properties) {
    if (RESERVED_INSTANCE_METHODS.includes(name)) continue;

    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (!descriptor) continue;

    // Check if it's a getter or setter
    if (descriptor.get || descriptor.set) {
      const virtual = schema.virtual(name);
      if (descriptor.get) {
        virtual.get(descriptor.get);
      }
      if (descriptor.set) {
        virtual.set(descriptor.set);
      }
    }
  }
}

/**
 * Set up lifecycle hooks on the schema
 */
function setLifeCycleCallbacks<T>(target: MongooseModelClass<T>, schema: Schema<T>): void {
  // Pre-save hook
  schema.pre('save', async function (next: CallbackWithoutResultAndOptionalError) {
    try {
      await target.beforeSave(this as unknown as HydratedDocument<T>);
      next();
    } catch (error) {
      next(error as Error);
    }
  });

  // Post-save hook
  schema.post('save', async function (doc: unknown) {
    await target.afterSave(doc as HydratedDocument<T>);
  });

  // Pre-deleteOne hook (replaces deprecated pre-remove)
  schema.pre(
    'deleteOne',
    { document: true, query: false },
    async function (next: CallbackWithoutResultAndOptionalError) {
      try {
        await target.beforeDelete(this as unknown as HydratedDocument<T>);
        next();
      } catch (error) {
        next(error as Error);
      }
    }
  );

  // Post-deleteOne hook (replaces deprecated post-remove)
  schema.post('deleteOne', { document: true, query: false }, async function (doc: unknown) {
    await target.afterDelete(doc as HydratedDocument<T>);
  });

  // Also support findOneAndDelete for query-level deletes
  schema.pre('findOneAndDelete', async function (next: CallbackWithoutResultAndOptionalError) {
    try {
      const doc = await this.model.findOne(this.getQuery());
      if (doc) {
        await target.beforeDelete(doc as HydratedDocument<T>);
      }
      next();
    } catch (error) {
      next(error as Error);
    }
  });
}

export default MongooseModelClass;
