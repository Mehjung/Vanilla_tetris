// ABOUTME: Performance tests for UI Update Coordinator
// ABOUTME: Validates 60fps consistency and frame timing requirements

import { jest } from '@jest/globals';
import UIUpdateCoordinator from '../../systems/UIUpdateCoordinator.js';

describe('UI Update Performance Tests', () => {
  let coordinator;
  let mockUIFacade;
  
  const FRAME_BUDGET_MS = 16.67; // 60fps requirement

  beforeEach(() => {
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

  describe('Frame Performance', () => {
    beforeEach(async () => {
      coordinator = new UIUpdateCoordinator();
      await coordinator.initialize({}, { UIFacade: mockUIFacade }, null);
    });

    test('should handle burst updates without frame drops', (done) => {
      const startTime = performance.now();

      // Simulate burst of updates (like clearing 4 lines at once)
      for (let i = 0; i < 10; i++) {
        coordinator.scheduleUIUpdate('GameManager', { 
          score: 1000 + (i * 100),
          lines: 10 + i,
          level: Math.floor((10 + i) / 10)
        }, 'high');
      }

      setTimeout(() => {
        const frameTime = performance.now() - startTime;
        
        // Should consolidate all updates into single UI call
        expect(mockUIFacade.updateGameStats).toHaveBeenCalledTimes(1);
        expect(frameTime).toBeLessThan(FRAME_BUDGET_MS * 2); // Allow some overhead
        done();
      }, 20);
    });

    test('should clean up resources on destroy', async () => {
      coordinator.scheduleUIUpdate('GameManager', { score: 100 });
      
      await coordinator.destroy();
      
      expect(coordinator.isInitialized).toBe(false);
    });
  });

  describe('Gaming Scenarios', () => {
    beforeEach(async () => {
      coordinator = new UIUpdateCoordinator();
      await coordinator.initialize({}, { UIFacade: mockUIFacade }, null);
    });

    test('should handle Tetris line clear efficiently', (done) => {
      // Simulate Tetris line clear sequence
      coordinator.scheduleUIUpdate('GameManager', { 
        score: 1000,
        lines: 4,
        level: 2
      }, 'high');

      coordinator.scheduleUIUpdate('GameOrchestrator', {
        status: 'line_clearing',
        animation: 'line_clear'
      }, 'normal');

      setTimeout(() => {
        expect(mockUIFacade.updateGameStats).toHaveBeenCalledTimes(1);
        done();
      }, 20);
    });
  });
});