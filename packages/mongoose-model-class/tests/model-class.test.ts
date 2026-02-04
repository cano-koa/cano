import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import mongoose, { Connection, Document } from 'mongoose';
import { MongooseModelClass } from '../src/index.js';

interface TestDocument extends Document {
  name: string;
  email: string;
}

class TestModel extends MongooseModelClass<TestDocument> {
  schema() {
    return {
      name: { type: String, required: true },
      email: { type: String, required: true },
    };
  }

  options() {
    return { timestamps: true };
  }

  // Instance method
  getUpperName() {
    return (this as unknown as TestDocument).name.toUpperCase();
  }

  // Static method
  static async findByEmail(email: string) {
    return (this as unknown as mongoose.Model<TestDocument>).findOne({ email });
  }

  // Virtual property
  get displayName(): string {
    return `User: ${(this as unknown as TestDocument).name}`;
  }
}

describe('MongooseModelClass', () => {
  let connection: Connection;

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/test-mongoose-model-class';
    connection = await mongoose.createConnection(uri).asPromise();
  });

  afterAll(async () => {
    if (connection) {
      await connection.dropDatabase();
      await connection.close();
    }
  });

  describe('static properties', () => {
    it('should expose mongoose adapter', () => {
      expect(MongooseModelClass.adapter).toBe(mongoose);
    });

    it('should expose Schema class', () => {
      expect(MongooseModelClass.Schema).toBe(mongoose.Schema);
    });

    it('should expose Schema.Types', () => {
      expect(MongooseModelClass.types).toBe(mongoose.Schema.Types);
    });

    it('should parse valid ObjectId', () => {
      const id = '507f1f77bcf86cd799439011';
      const result = MongooseModelClass.parseObjectId(id);
      expect(result).toBeInstanceOf(mongoose.Types.ObjectId);
      expect(result?.toString()).toBe(id);
    });

    it('should return null for invalid ObjectId', () => {
      const result = MongooseModelClass.parseObjectId('invalid');
      expect(result).toBeNull();
    });
  });

  describe('build', () => {
    it('should create a mongoose model', () => {
      const testModel = new TestModel();
      const Model = testModel.build(connection, 'TestUser');

      expect(Model).toBeDefined();
      expect(Model.modelName).toBe('TestUser');
    });

    it('should create model with correct schema fields', () => {
      const testModel = new TestModel();
      const Model = testModel.build(connection, 'TestUser2');
      const schema = Model.schema;

      expect(schema.path('name')).toBeDefined();
      expect(schema.path('email')).toBeDefined();
    });

    it('should apply schema options', () => {
      const testModel = new TestModel();
      const Model = testModel.build(connection, 'TestUser3');
      const schema = Model.schema;

      expect(schema.path('createdAt')).toBeDefined();
      expect(schema.path('updatedAt')).toBeDefined();
    });
  });

  describe('lifecycle hooks', () => {
    it('should call beforeSave hook', async () => {
      const beforeSaveSpy = vi.fn();

      class HookTestModel extends MongooseModelClass<TestDocument> {
        schema() {
          return {
            name: { type: String, required: true },
            email: { type: String, required: true },
          };
        }

        async beforeSave() {
          beforeSaveSpy();
        }
      }

      const hookModel = new HookTestModel();
      const Model = hookModel.build(connection, 'HookTest');

      const doc = new Model({ name: 'Test', email: 'test@example.com' });
      await doc.save();

      expect(beforeSaveSpy).toHaveBeenCalled();

      await Model.deleteMany({});
    });
  });

  describe('abstract schema method', () => {
    it('should require schema() to be implemented', () => {
      // @ts-expect-error - Testing abstract class behavior
      class InvalidModel extends MongooseModelClass<TestDocument> {}

      const model = new InvalidModel();
      expect(() => model.schema()).toThrow();
    });
  });
});
