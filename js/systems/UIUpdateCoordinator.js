// ABOUTME: Coordinates all UI updates through single frame-based pipeline
// ABOUTME: Prevents race conditions and ensures 60fps consistency

import IGameSystem from "../interfaces/IGameSystem.js";

export default class UIUpdateCoordinator extends IGameSystem {
  constructor() {
    super("UIUpdateCoordinator", ["UIFacade"]);
    this.updateQueue = new Set();
    this.frameScheduled = false;
    this.lastUpdateData = new Map(); // For change detection
    this.uiFacade = null;
  }

  async onInitialize() {
    this.uiFacade = this.getDependency("UIFacade");
  }

  /**
   * Schedule a UI update for batching
   * @param {string} source - Source system name
   * @param {Object} data - Update data
   * @param {string} priority - Priority level ('high', 'normal', 'low')
   */
  scheduleUIUpdate(source, data, priority = "normal") {
    if (!this.isInitialized) {
      console.warn("UIUpdateCoordinator not initialized, skipping update");
      return;
    }

    // Create update key for deduplication
    const updateKey = `${source}:${JSON.stringify(data)}`;

    // Check if data has changed
    const lastData = this.lastUpdateData.get(source);
    if (lastData && JSON.stringify(lastData) === JSON.stringify(data)) {
      return; // Skip duplicate update
    }

    // Store update
    this.lastUpdateData.set(source, data);
    this.updateQueue.add({
      source,
      data,
      priority,
      timestamp: performance.now(),
      key: updateKey,
    });

    // Schedule frame if not already scheduled
    if (!this.frameScheduled) {
      this.frameScheduled = true;
      requestAnimationFrame(() => this.flushUpdates());
    }
  }

  /**
   * Process all queued updates in single frame
   */
  flushUpdates() {
    if (this.updateQueue.size === 0) {
      this.frameScheduled = false;
      return;
    }

    // Convert Set to Array for sorting
    const updates = Array.from(this.updateQueue);

    // Sort by priority: high > normal > low
    const priorityOrder = { high: 3, normal: 2, low: 1 };
    updates.sort(
      (a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]
    );

    // Consolidate all data into single update
    const consolidatedData = this.consolidateUpdateData(updates);

    // Single UI update call
    if (this.uiFacade && this.uiFacade.updateGameStats) {
      this.uiFacade.updateGameStats(consolidatedData);
    }

    // Clear queue and reset flag
    this.updateQueue.clear();
    this.frameScheduled = false;
  }

  /**
   * Consolidate multiple updates into single data object
   */
  consolidateUpdateData(updates) {
    const consolidated = {};

    // Process in priority order - higher priority overwrites lower
    updates.forEach((update) => {
      Object.assign(consolidated, update.data);
    });

    return consolidated;
  }

  /**
   * Debug: Get update source statistics
   */
  getUpdateSourceStats() {
    const stats = {};
    this.lastUpdateData.forEach((data, source) => {
      stats[source] = (stats[source] || 0) + 1;
    });
    return stats;
  }

  /**
   * Debug: Get performance metrics
   */
  getPerformanceMetrics() {
    return {
      queueSize: this.updateQueue.size,
      frameScheduled: this.frameScheduled,
      sourcesTracked: this.lastUpdateData.size,
    };
  }

  async onDestroy() {
    // Clear all queued updates
    this.updateQueue.clear();
    this.lastUpdateData.clear();
    this.frameScheduled = false;
    this.uiFacade = null;
  }
}
