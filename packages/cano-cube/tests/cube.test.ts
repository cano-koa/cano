import { describe, it, expect, vi } from 'vitest';
import { Cube, type CanoInstance } from '../src/index.js';

const createMockCano = (): CanoInstance =>
  ({
    app: {
      paths: { config: '/config', api: '/api', root: '/' },
      config: {},
      controllers: {},
      services: {},
    },
    log: {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    use: vi.fn(),
  }) as unknown as CanoInstance;

class TestCube extends Cube {
  async up(): Promise<void> {
    this.bindToApp('controllers', 'TestController', { test: true });
  }
}

describe('Cube', () => {
  describe('constructor', () => {
    it('should throw error when cano is not provided', () => {
      expect(() => new TestCube(undefined as unknown as CanoInstance)).toThrow(
        'You must provide an instance of Cano to create a new Cube'
      );
    });

    it('should create cube with valid cano instance', () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      expect(cube).toBeInstanceOf(Cube);
    });
  });

  describe('validate', () => {
    it('should return true by default', async () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      const result = await cube.validate();
      expect(result).toBe(true);
    });
  });

  describe('prepare', () => {
    it('should return true by default', async () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      const result = await cube.prepare();
      expect(result).toBe(true);
    });
  });

  describe('up', () => {
    it('should be callable on child class', async () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      await expect(cube.up()).resolves.toBeUndefined();
    });
  });

  describe('bindToApp', () => {
    it('should add value to cano.app', async () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      await cube.up();
      expect(cano.app.controllers?.TestController).toEqual({ test: true });
    });
  });

  describe('bindToCano', () => {
    it('should call cano.use with middleware', () => {
      const cano = createMockCano();
      const cube = new TestCube(cano);
      const middleware = vi.fn();

      // Access protected method through any
      (cube as unknown as { bindToCano: (m: unknown) => void }).bindToCano(middleware);

      expect(cano.use).toHaveBeenCalledWith(middleware);
    });
  });
});
