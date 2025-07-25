import IGameSystem from "../interfaces/IGameSystem.js";

/**
 * NotificationManager - Zentrale Benachrichtigungsverwaltung
 *
 * Phase 5: UI Systems
 *
 * Eliminiert:
 * - GameUI.notification mixed concerns
 * - Scattered notification display logic
 * - Direct DOM manipulation from different systems
 *
 * Koordiniert:
 * - Toast notifications (score, level up, etc.)
 * - Achievement notifications
 * - System status messages
 * - Error notifications
 */
export default class NotificationManager extends IGameSystem {
  constructor() {
    // Keine Dependencies - verwende Event-System für lose Kopplung
    super("NotificationManager", []);

    // Notification state
    this.notifications = [];
    this.notificationContainer = null;
    this.maxNotifications = 5;
    this.nextId = 1;

    // Notification types configuration
    this.notificationTypes = {
      info: {
        icon: "ℹ️",
        className: "notification-info",
        defaultDuration: 3000,
      },
      success: {
        icon: "✅",
        className: "notification-success",
        defaultDuration: 3000, // 🐟 UX: Einheitliche Anzeigedauer
      },
      warning: {
        icon: "⚠️",
        className: "notification-warning",
        defaultDuration: 3000, // 🐟 UX: Einheitliche Anzeigedauer
      },
      error: {
        icon: "❌",
        className: "notification-error",
        defaultDuration: 4000, // 🐟 UX: Fehler etwas länger sichtbar
      },
      achievement: {
        icon: "🏆",
        className: "notification-achievement",
        defaultDuration: 3000, // 🐟 UX: Einheitliche Anzeigedauer
      },
      score: {
        icon: "💯",
        className: "notification-score",
        defaultDuration: 2000,
      },
    };
  }

  async onInitialize() {
    console.log("NotificationManager: Initializing notification system");

    // Create notification container
    this.createNotificationContainer();

    // Setup notification event listeners
    this.setupEventListeners();
  }

  async onStart() {
    console.log("NotificationManager: Starting notification management");

    // Inject notification styles
    this.injectNotificationStyles();

    // Clear any existing notifications
    this.clearAllNotifications();
  }

  /**
   * Check if NotificationManager is ready to show notifications
   */
  isReady() {
    return this.isInitialized && this.notificationContainer !== null;
  }

  async onStop() {
    console.log("NotificationManager: Stopping notification management");

    // Clear pending notifications
    this.clearAllNotifications();
  }

  async onDestroy() {
    console.log("NotificationManager: Destroying notification manager");

    // Remove notification container
    if (this.notificationContainer && this.notificationContainer.parentNode) {
      this.notificationContainer.parentNode.removeChild(
        this.notificationContainer
      );
    }

    // Clear references
    this.notificationContainer = null;
    this.notifications = [];
  }

  // === Core Notification Methods ===

  /**
   * Shows a notification
   * @param {string} type - Notification type (info, success, warning, error, achievement, score)
   * @param {string} title - Notification title
   * @param {string} message - Optional message content
   * @param {number} duration - Optional custom duration in ms
   * @param {Object} options - Additional options
   */
  show(type, title, message = "", duration = null, options = {}) {
    if (!this.isReady()) {
      console.warn("NotificationManager: Not ready, queuing notification");
      // Could queue for later if needed
      return null;
    }

    // Validate type
    if (!this.notificationTypes[type]) {
      console.warn(`NotificationManager: Unknown type '${type}', using 'info'`);
      type = "info";
    }

    const config = this.notificationTypes[type];
    const finalDuration = duration !== null ? duration : config.defaultDuration;

    // Create notification object
    const notification = {
      id: this.nextId++,
      type,
      title,
      message,
      duration: finalDuration,
      timestamp: Date.now(),
      element: null,
      options: { ...options },
    };

    // Create DOM element
    notification.element = this.createNotificationElement(notification, config);

    // Add to container
    if (this.notificationContainer) {
      this.notificationContainer.appendChild(notification.element);
      console.log(
        "🔍 DEBUG: Element added to container. Container children:",
        this.notificationContainer.children.length
      );
      console.log(
        "🔍 DEBUG: Container style:",
        this.notificationContainer.style.cssText
      );
      console.log("🔍 DEBUG: Element classes:", notification.element.className);
    }

    // Track notification
    this.notifications.push(notification);

    // Enforce max notifications limit
    this.enforceMaxNotifications();

    // Show animation
    setTimeout(() => {
      if (notification.element) {
        notification.element.classList.add("show");
        console.log(
          '🔍 DEBUG: Added "show" class. Final classes:',
          notification.element.className
        );
        console.log(
          "🔍 DEBUG: Element visible?",
          notification.element.offsetHeight > 0
        );
      }
    }, 10);

    // Auto-remove after duration
    // 🐟 FIX: Check persistent flag instead of duration
        // 🐟 FIX: Persistent flag has priority over duration
        if (notification.options.persistent) {
            console.log('🔍 DEBUG: Persistent notification - no auto-remove');
        } else {
            // Use default duration if duration is 0 or invalid
            const actualDuration = finalDuration > 0 ? finalDuration : config.defaultDuration;
            console.log('🔍 DEBUG: Auto-remove scheduled for', actualDuration, 'ms');
            setTimeout(() => {
                console.log('🔍 DEBUG: Auto-removing notification', notification.id);
                this.remove(notification.id);
            }, actualDuration);
        }

        console.log(`NotificationManager: Showing ${type} notification:`, title);
        return notification.id;
    }

    /**
     * Removes a notification by ID
     */
    remove(notificationId) {
        const notification = this.notifications.find(n => n.id === notificationId);
        if (!notification) {
            return;
        }

        // Start hide animation
        if (notification.element) {
            notification.element.classList.remove('show');
            notification.element.classList.add('hiding');

            // Remove from DOM after animation
            setTimeout(() => {
                if (notification.element && notification.element.parentNode) {
                    notification.element.parentNode.removeChild(notification.element);
                }
            }, 300);
        }

        // Remove from tracking
        const index = this.notifications.indexOf(notification);
        if (index > -1) {
            this.notifications.splice(index, 1);
        }

        console.log(`NotificationManager: Removed notification ${notificationId}`);
    }

    /**
     * Clears all notifications
     */
    clearAllNotifications() {
        const notificationIds = this.notifications.map(n => n.id);
        notificationIds.forEach(id => this.remove(id));
    }

    // === Specialized Notification Methods ===

    /**
     * Shows score-related notification
     */
    showScore(points, multiplier = 1) {
        const title = multiplier > 1 ? 
            `+${points.toLocaleString()} (x${multiplier})` : 
            `+${points.toLocaleString()}`;
            
        return this.show('score', title, '', 1500);
    }

    /**
     * Shows level up notification
     */
    showLevelUp(level) {
        return this.show('success', 'Level Up!', `Level ${level} reached`, 3000, {
            special: 'level-up'
        });
    }

    /**
     * Shows line clear notification
     */
    showLinesClear(count) {
        const messages = {
            1: 'Single!',
            2: 'Double!',
            3: 'Triple!',
            4: 'Tetris!'
        };

        const title = messages[count] || `${count} lines!`;
        const notificationType = count === 4 ? 'achievement' : 'success';
        
        return this.show(notificationType, title, '', 2000);
    }

  /**
   * Shows combo notification
   */
  showCombo(comboCount) {
    if (comboCount < 2) return null;

    return this.show("achievement", `${comboCount} COMBO!`, "", 2000, {
      special: "combo",
    });
  }

  /**
   * Shows achievement notification
   */
  showAchievement(title, description, icon = "🏆") {
    return this.show("achievement", title, description, 4000, {
      customIcon: icon,
      special: "achievement",
    });
  }

  /**
   * Shows error notification
   */
  showError(message) {
    return this.show("error", "Error", message, 5000);
  }

  /**
   * Shows system status notification
   */
  showStatus(message, type = "info") {
    return this.show(type, "System", message, 3000);
  }

  /**
   * Shows welcome message for game start
   */
  showWelcomeMessage() {
    console.log("🔍 DEBUG: showWelcomeMessage called on NotificationManager");
    console.log("🔍 DEBUG: Container exists?", !!this.notificationContainer);
    // Show welcome notification
    const welcomeId = this.show(
      "info",
      "Welcome to Tetris Deluxe!",
      "Press SPACE to start playing",
      0,
      {
        customIcon: "🎮",
        special: "welcome",
        persistent: false,
      }
    );

    console.log("🔍 DEBUG: show() returned ID:", welcomeId);
    console.log("NotificationManager: Welcome message displayed");
    return welcomeId;
  }

  /**
   * Hides welcome message when game starts
   */
  hideWelcomeMessage() {
    // Find and remove welcome notification
    const welcomeNotification = this.notifications.find(
      (n) => n.options && n.options.special === "welcome"
    );

    if (welcomeNotification) {
      this.remove(welcomeNotification.id);
      console.log("NotificationManager: Welcome message hidden");
    }
  }

  /**
   * Shows Game Over Modal with New Game button (Legacy functionality)
   * BEST PRACTICE: Modal UI in NotificationManager, Game Logic in GameOrchestrator
   */
  showGameOverModal(gameStats = {}) {
    console.log("🎮 [NOTIFICATION MANAGER] Showing Game Over Modal");

    // Remove any existing modal
    this.hideGameOverModal();

    // Create modal overlay
    const overlay = document.createElement("div");
    overlay.className = "game-over-modal-overlay";
    overlay.id = "game-over-modal";

    // Modal styling
    overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 20000;
            backdrop-filter: blur(5px);
            animation: fadeIn 0.3s ease-in-out;
        `;

    // Create modal content
    const modal = document.createElement("div");
    modal.className = "game-over-modal";
    modal.style.cssText = `
            background: linear-gradient(135deg, rgba(30, 30, 50, 0.95), rgba(20, 20, 40, 0.95));
            border: 2px solid #ff4444;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 8px 32px rgba(255, 68, 68, 0.3);
            text-align: center;
            color: white;
            font-family: var(--font-primary, Arial);
            max-width: 400px;
            min-width: 320px;
            animation: modalSlideIn 0.4s ease-out;
        `;

    // Game Over Title
    const title = document.createElement("h2");
    title.textContent = "GAME OVER";
    title.style.cssText = `
            color: #ff4444;
            font-size: 2.5em;
            margin: 0 0 20px 0;
            text-shadow: 0 0 10px rgba(255, 68, 68, 0.5);
            font-weight: bold;
        `;

    // Game Stats
    const statsDiv = document.createElement("div");
    statsDiv.className = "game-stats";
    statsDiv.style.cssText = `
            margin: 20px 0;
            padding: 16px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.1);
        `;

    const statsHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 14px;">
                <div><strong>Score:</strong> ${(
                  gameStats.score || 0
                ).toLocaleString()}</div>
                <div><strong>Level:</strong> ${gameStats.level || 1}</div>
                <div><strong>Lines:</strong> ${gameStats.lines || 0}</div>
                <div><strong>Time:</strong> ${this.formatGameTime(
                  gameStats.gameTime || 0
                )}</div>
            </div>
        `;
    statsDiv.innerHTML = statsHTML;

    // New Game Button
    const newGameBtn = document.createElement("button");
    newGameBtn.textContent = "New Game";
    newGameBtn.className = "new-game-button";
    newGameBtn.style.cssText = `
            background: linear-gradient(135deg, #00ff88, #00cc6a);
            border: none;
            border-radius: 8px;
            padding: 12px 24px;
            font-size: 16px;
            font-weight: bold;
            color: white;
            cursor: pointer;
            margin: 20px 10px 0 10px;
            transition: all 0.2s ease;
            text-transform: uppercase;
            box-shadow: 0 4px 12px rgba(0, 255, 136, 0.3);
        `;

    // Button hover effects
    newGameBtn.addEventListener("mouseover", () => {
      newGameBtn.style.transform = "translateY(-2px)";
      newGameBtn.style.boxShadow = "0 6px 16px rgba(0, 255, 136, 0.4)";
    });

    newGameBtn.addEventListener("mouseout", () => {
      newGameBtn.style.transform = "translateY(0)";
      newGameBtn.style.boxShadow = "0 4px 12px rgba(0, 255, 136, 0.3)";
    });

    // New Game button click handler
    newGameBtn.addEventListener("click", () => {
      console.log(
        "🎮 [GAME OVER MODAL] New Game clicked - triggering clean reset"
      );
      this.triggerNewGame();
    });

    // Assemble modal
    modal.appendChild(title);
    modal.appendChild(statsDiv);
    modal.appendChild(newGameBtn);
    overlay.appendChild(modal);

    // Add to DOM
    document.body.appendChild(overlay);

    // Inject modal animations if not exists
    this.injectModalStyles();

    console.log("🎮 [NOTIFICATION MANAGER] Game Over Modal displayed");
    return overlay;
  }

  /**
   * Hides Game Over Modal
   */
  hideGameOverModal() {
    const existingModal = document.getElementById("game-over-modal");
    if (existingModal) {
      // Fade out animation
      existingModal.style.animation = "fadeOut 0.3s ease-in-out forwards";
      setTimeout(() => {
        if (existingModal.parentNode) {
          existingModal.parentNode.removeChild(existingModal);
        }
      }, 300);
      console.log("🎮 [NOTIFICATION MANAGER] Game Over Modal hidden");
    }
  }

  /**
   * Triggers New Game through GameOrchestrator
   * BEST PRACTICE: UI triggers Application Layer, not direct game logic
   */
  triggerNewGame() {
    try {
      // Hide modal first
      this.hideGameOverModal();

      // BEST PRACTICE: Event-Pattern für lose Kopplung - kein direkter System-Zugriff
      // NotificationManager emittiert Event, GameOrchestrator hört zu
      const eventSystem = this.systemFactory?.eventSystem;
      if (eventSystem) {
        eventSystem.emit("NEW_GAME_REQUESTED", {
          source: "GameOverModal",
          timestamp: Date.now(),
          resetType: "FULL_RESET", // Wie F5 refresh
        });
        console.log(
          "🎮 [NOTIFICATION MANAGER] NEW_GAME_REQUESTED event emitted"
        );
      } else {
        console.error(
          "🎮 [NOTIFICATION MANAGER] EventSystem not available for New Game request"
        );
      }
    } catch (error) {
      console.error(
        "🎮 [NOTIFICATION MANAGER] Error triggering new game:",
        error
      );
    }
  }

  /**
   * Formats game time for display
   */
  formatGameTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  }

  // === Private Helper Methods ===

  createNotificationContainer() {
    this.notificationContainer = document.createElement("div");
    this.notificationContainer.className = "notification-container";
    this.notificationContainer.id = "notification-container";

    // Position container
    this.notificationContainer.style.cssText = `
            position: fixed;
            top: 80px; /* FIXED: Platz für Header + UI-Buttons */
            right: 20px;
            z-index: 10000;
            pointer-events: none;
            display: flex;
            flex-direction: column;
            gap: 8px;
            max-width: 350px;
            width: auto;
            height: auto;
            min-width: 300px;
        `;

    document.body.appendChild(this.notificationContainer);
    console.log("NotificationManager: Created notification container");
  }

  createNotificationElement(notification, config) {
    const element = document.createElement("div");
    element.className = `notification ${config.className}`;
    element.id = `notification-${notification.id}`;

    // Base styles
    element.style.cssText = `
            background: rgba(30, 30, 50, 0.95);
            border: 1px solid var(--color-primary, #00d4ff);
            border-radius: 8px;
            padding: 12px 16px;
            margin-bottom: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            backdrop-filter: blur(10px);
            color: white;
            font-family: var(--font-primary, Arial);
            font-size: 14px;
            pointer-events: auto;
            cursor: pointer;
            opacity: 0;
            transition: all 0.3s ease;
            max-width: 100%;
            word-wrap: break-word;
        `;

    // Type-specific styling
    this.applyTypeSpecificStyling(element, notification, config);

    // Create content
    const content = this.createNotificationContent(notification, config);
    element.appendChild(content);

    // Add click to dismiss
    element.addEventListener("click", () => {
      this.remove(notification.id);
    });

    // Show state styles
    element.classList.add("notification-enter");

    return element;
  }

  createNotificationContent(notification, config) {
    const content = document.createElement("div");
    content.className = "notification-content";

    // Icon and title row
    const header = document.createElement("div");
    header.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: bold;
        `;

    // Icon
    const icon = document.createElement("span");
    icon.className = "notification-icon";
    icon.textContent = notification.options.customIcon || config.icon;
    icon.style.fontSize = "16px";
    header.appendChild(icon);

    // Title
    const title = document.createElement("span");
    title.className = "notification-title";
    title.textContent = notification.title;
    title.style.flex = "1";
    header.appendChild(title);

    content.appendChild(header);

    // Message (if provided)
    if (notification.message) {
      const message = document.createElement("div");
      message.className = "notification-message";
      message.textContent = notification.message;
      message.style.cssText = `
                margin-top: 4px;
                font-size: 12px;
                opacity: 0.9;
                line-height: 1.3;
            `;
      content.appendChild(message);
    }

    return content;
  }

  applyTypeSpecificStyling(element, notification, config) {
    switch (notification.type) {
      case "success":
        element.style.borderColor = "#00ff88";
        element.style.background = "rgba(0, 255, 136, 0.1)";
        break;
      case "warning":
        element.style.borderColor = "#ffaa00";
        element.style.background = "rgba(255, 170, 0, 0.1)";
        break;
      case "error":
        element.style.borderColor = "#ff4444";
        element.style.background = "rgba(255, 68, 68, 0.1)";
        break;
      case "achievement":
        element.style.borderColor = "#ffd700";
        element.style.background = "rgba(255, 215, 0, 0.1)";
        element.style.boxShadow = "0 4px 12px rgba(255, 215, 0, 0.3)";
        break;
      case "score":
        element.style.borderColor = "#00d4ff";
        element.style.background = "rgba(0, 212, 255, 0.1)";
        break;
    }

    // Special effects for certain notifications
    if (notification.options.special === "level-up") {
      element.style.animation = "pulse 0.5s ease-in-out 2";
    } else if (notification.options.special === "combo") {
      element.style.animation = "bounce 0.6s ease-in-out";
    }
  }

  setupEventListeners() {
    // 🎮 GAMING STANDARD: UI Input Consumption Events
    if (this.systemFactory?.eventSystem) {
      console.log('🎮 NotificationManager: Setting up UI input listeners');
      
      // Listen for immediate UI responses (< 16ms)
      this.systemFactory.eventSystem.on('UI_INPUT_CONSUMED', (data) => {
        console.log('🎮 NotificationManager: UI input consumed:', data.action, 'at', data.timestamp);
        
        // Immediate UI responses based on action
        switch (data.action) {
          case 'DISMISS_WELCOME':
            this.handleImmediateWelcomeDismiss(data);
            break;
          
          // Future immediate UI actions can be added here
          // case 'CLOSE_MODAL': this.handleModalClose(data); break;
          
          default:
            console.warn('🎮 NotificationManager: Unknown UI action:', data.action);
        }
      });
    } else {
      console.warn('🎮 NotificationManager: EventSystem not available for UI input listeners');
    }
    
    console.log("NotificationManager: Event listeners setup complete");
  }

  /**
   * 🎮 Gaming Standard: Immediate Welcome Message Dismiss
   * Called when Space is pressed - < 16ms response time
   */
  handleImmediateWelcomeDismiss(data) {
    const startTime = performance.now();
    
    console.log('🎮 NotificationManager: Immediate welcome dismiss triggered');
    
    // Find and immediately hide welcome notification
    const welcomeNotification = this.notifications.find(
      (n) => n.options && n.options.special === "welcome"
    );

    if (welcomeNotification) {
      console.log('🎮 NotificationManager: Found welcome notification, dismissing immediately');
      
      // Immediate removal (no animation delay for UI responsiveness)
      this.remove(welcomeNotification.id);
      
      const responseTime = performance.now() - startTime;
      console.log(`🎮 NotificationManager: Welcome dismissed in ${responseTime.toFixed(2)}ms`);
      
      // Emit confirmation for other systems
      this.systemFactory?.eventSystem?.emit('WELCOME_DISMISSED', {
        method: 'immediate',
        responseTime: responseTime,
        triggeredBy: data.keyCode
      });
    } else {
      console.log('🎮 NotificationManager: No welcome notification found to dismiss');
    }
  }

  enforceMaxNotifications() {
    while (this.notifications.length > this.maxNotifications) {
      const oldest = this.notifications[0];
      this.remove(oldest.id);
    }
  }

  // === CSS Animation Definitions ===

  injectNotificationStyles() {
    if (document.getElementById("notification-manager-styles")) {
      return; // Already injected
    }

    const styles = document.createElement("style");
    styles.id = "notification-manager-styles";
    styles.textContent = `
            .notification.show {
                transform: translateX(0) !important;
                opacity: 1 !important;
            }
            
            .notification.hiding {
                transform: translateX(400px) !important;
                opacity: 0 !important;
            }
            
            @keyframes pulse {
                0%, 100% { transform: scale(1); }
                50% { transform: scale(1.05); }
            }
            
            @keyframes bounce {
                0%, 20%, 50%, 80%, 100% { transform: translateY(0); }
                40% { transform: translateY(-10px); }
                60% { transform: translateY(-5px); }
            }
        `;

    document.head.appendChild(styles);
  }

  /**
   * Injects modal animation styles
   */
  injectModalStyles() {
    if (document.getElementById("modal-animation-styles")) {
      return; // Already injected
    }

    const styles = document.createElement("style");
    styles.id = "modal-animation-styles";
    styles.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            
            @keyframes fadeOut {
                from { opacity: 1; }
                to { opacity: 0; }
            }
            
            @keyframes modalSlideIn {
                from { 
                    opacity: 0;
                    transform: scale(0.7) translateY(-50px);
                }
                to { 
                    opacity: 1;
                    transform: scale(1) translateY(0);
                }
            }
        `;

    document.head.appendChild(styles);
  }

  // === Debug and Status Methods ===

  getStatus() {
    return {
      ...super.getStatus(),
      activeNotifications: this.notifications.length,
      maxNotifications: this.maxNotifications,
      containerExists: !!this.notificationContainer,
    };
  }

  debug() {
    console.log("NotificationManager Debug:");
    console.log("Active notifications:", this.notifications.length);
    console.log("Container element:", this.notificationContainer);
    console.log(
      "Notifications:",
      this.notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        age: Date.now() - n.timestamp,
      }))
    );
  }
}
