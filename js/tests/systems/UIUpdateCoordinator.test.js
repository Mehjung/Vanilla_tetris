// ABOUTME: Unit tests for UI Update Coordinator system
// ABOUTME: Tests batching, deduplication, and 60fps performance requirements

import { jest } from '@jest/globals';
import IGameSystem from '../../interfaces/IGameSystem.js';

// This import will fail until we implement the class - that's the point of TDD
import UIUpdateCoordinator from '../../systems/UIUpdateCoordinator.js';

describe('UI Update Coordinator', () => {
  let coordinator;
  let mockUIFacade;

  beforeEach(() => {
    // Mock only what we need - UIFacade for testing
    mockUIFacade = {
      updateGameStats: jest.fn(),
      systemName: 'UIFacade',
      isReady: () => true
    };
  });

  afterEach(() => {
    if (coordinator && coordinator.destroy) {
      coordinator.destroy();
    }
    jest.clearAllTimers();
  });

  describe('Basic System Setup', () => {
    test('should be constructable', () => {
      coordinator = new UIUpdateCoordinator();
      expect(coordinator).toBeDefined();
    });

    test('should extend IGameSystem', () => {
      coordinator = new UIUpdateCoordinator();
      expect(coordinator).toBeInstanceOf(IGameSystem);
    });

    test('should declare UIFacade as dependency', () => {
      coordinator = new UIUpdateCoordinator();
      expect(coordinator.dependencies).toContain('UIFacade');
      expect(coordinator.systemName).toBe('UIUpdateCoordinator');
    });
  });

  describe('UI Update Scheduling', () => {
    beforeEach(async () => {
      coordinator = new UIUpdateCoordinator();
      await coordinator.initialize({}, { UIFacade: mockUIFacade }, null);
    });

    test('should have scheduleUIUpdate method', () => {
      expect(typeof coordinator.scheduleUIUpdate).toBe('function');
    });

    test('should batch multiple updates in single frame', (done) => {
      coordinator.scheduleUIUpdate('GameManager', { score: 100 });
      coordinator.scheduleUIUpdate('GameOrchestrator', { level: 1 });
      
      // Should only call UIFacade once after batching
      setTimeout(() => {
        expect(mockUIFacade.updateGameStats).toHaveBeenCalledTimes(1);
        done();
      }, 20); // Wait longer than RAF
    });

    test('should deduplicate identical updates', (done) => {
      const sameData = { score: 100, level: 1 };
      
      coordinator.scheduleUIUpdate('GameManager', sameData);
      coordinator.scheduleUIUpdate('GameManager', sameData); // Duplicate
      
      setTimeout(() => {
        expect(mockUIFacade.updateGameStats).toHaveBeenCalledTimes(1);
        done();
      }, 20);
    });
  });

  describe('Performance Requirements', () => {
    beforeEach(async () => {
      coordinator = new UIUpdateCoordinator();
      await coordinator.initialize({}, { UIFacade: mockUIFacade }, null);
    });

    test('should handle priority ordering', (done) => {
      coordinator.scheduleUIUpdate('GameManager', { score: 100 }, 'high');
      coordinator.scheduleUIUpdate('MetricsSystem', { fps: 60 }, 'low');
      
      setTimeout(() => {
        const calls = mockUIFacade.updateGameStats.mock.calls;
        expect(calls.length).toBe(1);
        // Should consolidate both updates
        expect(calls[0][0]).toMatchObject({ score: 100, fps: 60 });
        done();
      }, 20);
    });
  });
});