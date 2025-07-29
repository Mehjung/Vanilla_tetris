// ABOUTME: Jest test setup and configuration
// ABOUTME: Sets up DOM and global test environment

import { jest } from '@jest/globals';
import 'jest-environment-jsdom';

// Mock DOM APIs that might not be available in jsdom
global.requestAnimationFrame = jest.fn(cb => setTimeout(cb, 16));
global.cancelAnimationFrame = jest.fn(id => clearTimeout(id));
global.performance = global.performance || {
  now: jest.fn(() => Date.now())
};

// Mock canvas for rendering tests
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  fillRect: jest.fn(),
  clearRect: jest.fn(),
  getImageData: jest.fn(() => ({ data: [] })),
  putImageData: jest.fn(),
  createImageData: jest.fn(() => ({ data: [] })),
  setTransform: jest.fn(),
  drawImage: jest.fn(),
  save: jest.fn(),
  fillText: jest.fn(),
  restore: jest.fn(),
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  closePath: jest.fn(),
  stroke: jest.fn(),
  translate: jest.fn(),
  scale: jest.fn(),
  rotate: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  measureText: jest.fn(() => ({ width: 0 })),
  transform: jest.fn(),
  rect: jest.fn(),
  clip: jest.fn(),
}));

// Console silence for performance tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: console.error // Keep errors visible
};