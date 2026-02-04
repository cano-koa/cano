import { Cube } from 'cano-cube';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Error options for CanoError
 */
export interface CanoErrorOptions {
  code?: string;
  description?: string;
  status?: number;
  data?: unknown;
}

/**
 * Error type definition
 */
export interface ErrorTypeDefinition {
  description: string;
  status: number;
}

/**
 * Error file configuration
 */
export interface ErrorFileConfig {
  opts?: {
    className?: string;
    unknownError?: CanoErrorOptions;
  };
  [key: string]: ErrorTypeDefinition | ErrorFileConfig['opts'] | undefined;
}

/**
 * Default error options
 */
const DEFAULT_OPTIONS: Required<CanoErrorOptions> = {
  code: 'unknownError',
  description: 'Please contact the API provider for more information.',
  status: 500,
  data: undefined,
};

/**
 * Base error class for Cano framework.
 *
 * Provides structured error handling with codes, descriptions, and HTTP status.
 *
 * @example
 * ```typescript
 * throw new CanoError('Something went wrong', {
 *   code: 'VALIDATION_ERROR',
 *   description: 'Invalid input data',
 *   status: 400,
 *   data: { field: 'email' }
 * });
 * ```
 */
export class CanoError extends Error {
  /** Original error if wrapped */
  public readonly original: Error;

  /** Error content for API response */
  public readonly content: {
    code: string;
    description: string;
    data?: unknown;
  };

  /** Full error content including message */
  public readonly fullContent: {
    code: string;
    description: string;
    message: string;
    data?: unknown;
  };

  /** HTTP status code */
  public readonly status: number;

  constructor(err: string | Error = 'An error has occurred.', opts: CanoErrorOptions = {}) {
    const original = typeof err === 'string' ? new Error(err) : err;
    super(original.message);

    this.original = original;
    this.name = 'CanoError';

    const mergedOpts = { ...DEFAULT_OPTIONS, ...opts };
    const { code, description, status, data } = mergedOpts;

    this.status = status;
    this.content = { code, description };
    this.fullContent = { code, description, message: this.message };

    if (data !== undefined) {
      this.content.data = data;
      this.fullContent.data = data;
    }

    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, CanoError);
    }
  }

  /**
   * Handler to ensure error is a CanoError
   */
  static handler(err: Error | CanoError, opts: CanoErrorOptions = {}): CanoError {
    if (err instanceof CanoError) {
      return err;
    }
    return new CanoError(err, opts);
  }
}

/**
 * Factory for creating custom error classes
 */
export type CustomErrorClass = {
  new (code: string, err?: string | Error, data?: unknown): CanoError;
  handler(err: Error): CanoError;
};

/**
 * Cube for loading and registering error handlers in the Cano app.
 *
 * Error definitions are loaded from the `api/errors` directory and:
 * - Create custom error classes based on error definitions
 * - Expose error classes as globals
 *
 * @example
 * ```typescript
 * // api/errors/UserError.js
 * export default {
 *   opts: {
 *     className: 'UserError',
 *     unknownError: { status: 500, description: 'Unknown user error' }
 *   },
 *   notFound: { status: 404, description: 'User not found' },
 *   invalidEmail: { status: 400, description: 'Invalid email format' }
 * };
 *
 * // Usage
 * throw new UserError('notFound', 'User with id 123 not found');
 * throw new UserError('invalidEmail', 'Email validation failed', { email: 'bad' });
 * ```
 */
export class ErrorCube extends Cube {
  /**
   * Prepare phase - exposes CanoError globally
   */
  async prepare(): Promise<boolean> {
    (globalThis as Record<string, unknown>)['CanoError'] = CanoError;
    return true;
  }

  /**
   * Up phase - loads all error definitions and creates custom error classes
   */
  async up(): Promise<void> {
    const errorsPath = join(this.cano.app.paths.api, '/errors');
    const errorFiles = await loadErrorFiles(errorsPath);

    for (const [fileName, errorConfig] of Object.entries(errorFiles)) {
      const opts = extractOpts(errorConfig);
      const className = opts.className ?? fileName;
      const CustomError = buildErrorClass(errorConfig, opts);

      (globalThis as Record<string, unknown>)[className] = CustomError;
    }
  }
}

/**
 * Load all error definition files from a directory
 */
async function loadErrorFiles(dirPath: string): Promise<Record<string, ErrorFileConfig>> {
  const files: Record<string, ErrorFileConfig> = {};

  if (!existsSync(dirPath)) {
    return files;
  }

  const entries = readdirSync(dirPath);

  for (const entry of entries) {
    const filePath = join(dirPath, entry);
    const stat = statSync(filePath);

    if (stat.isDirectory()) {
      const subFiles = await loadErrorFiles(filePath);
      Object.assign(files, subFiles);
      continue;
    }

    const ext = extname(entry);
    if (!['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'].includes(ext)) {
      continue;
    }

    const fileName = basename(entry, ext);
    const fileUrl = pathToFileURL(filePath).href;

    try {
      const imported = await import(fileUrl);
      files[fileName] = imported.default ?? imported;
    } catch (error) {
      console.error(`Failed to load error file: ${filePath}`, error);
    }
  }

  return files;
}

/**
 * Extract opts from error config and remove from config
 */
function extractOpts(
  config: ErrorFileConfig
): NonNullable<ErrorFileConfig['opts']> & { unknownError: CanoErrorOptions } {
  const { opts = {} } = config;
  delete config.opts;
  return {
    ...opts,
    unknownError: { ...DEFAULT_OPTIONS, ...opts.unknownError },
  };
}

/**
 * Build a custom error class from error definitions
 */
function buildErrorClass(
  typesErrors: ErrorFileConfig,
  userOpts: { unknownError: CanoErrorOptions }
): CustomErrorClass {
  const { unknownError = {} } = userOpts;

  // Create the custom error class
  const CustomError = function (
    this: CanoError,
    code: string,
    err?: string | Error,
    data?: unknown
  ) {
    let opts: CanoErrorOptions = {};

    if (code !== 'unknownError') {
      const errorDef = typesErrors[code] as ErrorTypeDefinition | undefined;
      if (errorDef && typeof errorDef === 'object' && 'description' in errorDef) {
        opts = {
          ...unknownError,
          description: errorDef.description,
          status: errorDef.status,
          code,
        };
      } else {
        opts = { ...unknownError };
      }
    } else {
      opts = { ...unknownError };
    }

    if (data !== undefined) {
      opts.data = data;
    }

    // Call CanoError constructor
    const instance = new CanoError(err, opts);
    Object.setPrototypeOf(instance, CustomError.prototype);
    return instance;
  } as unknown as CustomErrorClass;

  // Set up prototype chain
  CustomError.prototype = Object.create(CanoError.prototype);
  CustomError.prototype.constructor = CustomError;

  // Add static handler method
  Object.defineProperty(CustomError, 'handler', {
    value: function (err: Error): CanoError {
      if (err instanceof CanoError) {
        return err;
      }
      return new CustomError('unknownError', err);
    },
    enumerable: false,
  });

  return CustomError;
}

// Backward compatibility alias
export { ErrorCube as CubeError };

export default ErrorCube;
