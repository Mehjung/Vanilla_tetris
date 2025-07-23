import IGameSystem from '../interfaces/IGameSystem.js';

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
        super('NotificationManager', []);
        
        // Notification state
        this.notifications = [];
        this.notificationContainer = null;
        this.maxNotifications = 5;
        this.nextId = 1;
        
        // Notification types configuration
        this.notificationTypes = {
            info: {
                icon: 'ℹ️',
                className: 'notification-info',
                defaultDuration: 3000
            },
            success: {
                icon: '✅',
                className: 'notification-success', 
                defaultDuration: 2000
            },
            warning: {
                icon: '⚠️',
                className: 'notification-warning',
                defaultDuration: 4000
            },
            error: {
                icon: '❌',
                className: 'notification-error',
                defaultDuration: 5000
            },
            achievement: {
                icon: '🏆',
                className: 'notification-achievement',
                defaultDuration: 4000
            },
            score: {
                icon: '💯',
                className: 'notification-score',
                defaultDuration: 2000
            }
        };
    }

    async onInitialize() {
        console.log('NotificationManager: Initializing notification system');
        
        // Create notification container
        this.createNotificationContainer();
        
        // Setup notification event listeners
        this.setupEventListeners();
    }

    async onStart() {
        console.log('NotificationManager: Starting notification management');
        
        // Clear any existing notifications
        this.clearAllNotifications();
    }

    async onStop() {
        console.log('NotificationManager: Stopping notification management');
        
        // Clear pending notifications
        this.clearAllNotifications();
    }

    async onDestroy() {
        console.log('NotificationManager: Destroying notification manager');
        
        // Remove notification container
        if (this.notificationContainer && this.notificationContainer.parentNode) {
            this.notificationContainer.parentNode.removeChild(this.notificationContainer);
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
    show(type, title, message = '', duration = null, options = {}) {
        if (!this.isReady()) {
            console.warn('NotificationManager: Not ready, queuing notification');
            // Could queue for later if needed
            return null;
        }

        // Validate type
        if (!this.notificationTypes[type]) {
            console.warn(`NotificationManager: Unknown type '${type}', using 'info'`);
            type = 'info';
        }

        const config = this.notificationTypes[type];
        const finalDuration = duration || config.defaultDuration;

        // Create notification object
        const notification = {
            id: this.nextId++,
            type,
            title,
            message,
            duration: finalDuration,
            timestamp: Date.now(),
            element: null,
            options: { ...options }
        };

        // Create DOM element
        notification.element = this.createNotificationElement(notification, config);
        
        // Add to container
        if (this.notificationContainer) {
            this.notificationContainer.appendChild(notification.element);
        }

        // Track notification
        this.notifications.push(notification);

        // Enforce max notifications limit
        this.enforceMaxNotifications();

        // Show animation
        setTimeout(() => {
            if (notification.element) {
                notification.element.classList.add('show');
            }
        }, 10);

        // Auto-remove after duration
        if (finalDuration > 0) {
            setTimeout(() => {
                this.remove(notification.id);
            }, finalDuration);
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
        const type = count === 4 ? 'achievement' : 'success';
        
        return this.show(type, title, '', 2000);
    }

    /**
     * Shows combo notification
     */
    showCombo(comboCount) {
        if (comboCount < 2) return null;
        
        return this.show('achievement', `${comboCount} COMBO!`, '', 2000, {
            special: 'combo'
        });
    }

    /**
     * Shows achievement notification
     */
    showAchievement(title, description, icon = '🏆') {
        return this.show('achievement', title, description, 4000, {
            customIcon: icon,
            special: 'achievement'
        });
    }

    /**
     * Shows error notification
     */
    showError(message) {
        return this.show('error', 'Error', message, 5000);
    }

    /**
     * Shows system status notification
     */
    showStatus(message, type = 'info') {
        return this.show(type, 'System', message, 3000);
    }

    /**
     * Shows welcome message for game start
     */
    showWelcomeMessage() {
        // Show welcome notification
        const welcomeId = this.show('info', 'Welcome to Tetris Deluxe!', 'Press SPACE to start playing', 0, {
            customIcon: '🎮',
            special: 'welcome',
            persistent: true // Don't auto-remove
        });
        
        console.log('NotificationManager: Welcome message displayed');
        return welcomeId;
    }

    /**
     * Hides welcome message when game starts
     */
    hideWelcomeMessage() {
        // Find and remove welcome notification
        const welcomeNotification = this.notifications.find(n => 
            n.options && n.options.special === 'welcome'
        );
        
        if (welcomeNotification) {
            this.remove(welcomeNotification.id);
            console.log('NotificationManager: Welcome message hidden');
        }
    }

    // === Private Helper Methods ===

    createNotificationContainer() {
        this.notificationContainer = document.createElement('div');
        this.notificationContainer.className = 'notification-container';
        this.notificationContainer.id = 'notification-container';
        
        // Position container
        this.notificationContainer.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            pointer-events: none;
            display: flex;
            flex-direction: column;
            gap: 8px;
            max-width: 350px;
        `;
        
        document.body.appendChild(this.notificationContainer);
        console.log('NotificationManager: Created notification container');
    }

    createNotificationElement(notification, config) {
        const element = document.createElement('div');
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
            transform: translateX(400px);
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
        element.addEventListener('click', () => {
            this.remove(notification.id);
        });

        // Show state styles
        element.classList.add('notification-enter');

        return element;
    }

    createNotificationContent(notification, config) {
        const content = document.createElement('div');
        content.className = 'notification-content';
        
        // Icon and title row
        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: bold;
        `;

        // Icon
        const icon = document.createElement('span');
        icon.className = 'notification-icon';
        icon.textContent = notification.options.customIcon || config.icon;
        icon.style.fontSize = '16px';
        header.appendChild(icon);

        // Title
        const title = document.createElement('span');
        title.className = 'notification-title';
        title.textContent = notification.title;
        title.style.flex = '1';
        header.appendChild(title);

        content.appendChild(header);

        // Message (if provided)
        if (notification.message) {
            const message = document.createElement('div');
            message.className = 'notification-message';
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
            case 'success':
                element.style.borderColor = '#00ff88';
                element.style.background = 'rgba(0, 255, 136, 0.1)';
                break;
            case 'warning':
                element.style.borderColor = '#ffaa00';
                element.style.background = 'rgba(255, 170, 0, 0.1)';
                break;
            case 'error':
                element.style.borderColor = '#ff4444';
                element.style.background = 'rgba(255, 68, 68, 0.1)';
                break;
            case 'achievement':
                element.style.borderColor = '#ffd700';
                element.style.background = 'rgba(255, 215, 0, 0.1)';
                element.style.boxShadow = '0 4px 12px rgba(255, 215, 0, 0.3)';
                break;
            case 'score':
                element.style.borderColor = '#00d4ff';
                element.style.background = 'rgba(0, 212, 255, 0.1)';
                break;
        }

        // Special effects for certain notifications
        if (notification.options.special === 'level-up') {
            element.style.animation = 'pulse 0.5s ease-in-out 2';
        } else if (notification.options.special === 'combo') {
            element.style.animation = 'bounce 0.6s ease-in-out';
        }
    }

    setupEventListeners() {
        // Could listen to global events here if needed
        // For now, notifications are triggered via direct method calls
        console.log('NotificationManager: Event listeners setup complete');
    }

    enforceMaxNotifications() {
        while (this.notifications.length > this.maxNotifications) {
            const oldest = this.notifications[0];
            this.remove(oldest.id);
        }
    }

    // === CSS Animation Definitions ===
    
    injectNotificationStyles() {
        if (document.getElementById('notification-manager-styles')) {
            return; // Already injected
        }

        const styles = document.createElement('style');
        styles.id = 'notification-manager-styles';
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

    // === Debug and Status Methods ===

    getStatus() {
        return {
            ...super.getStatus(),
            activeNotifications: this.notifications.length,
            maxNotifications: this.maxNotifications,
            containerExists: !!this.notificationContainer
        };
    }

    debug() {
        console.log('NotificationManager Debug:');
        console.log('Active notifications:', this.notifications.length);
        console.log('Container element:', this.notificationContainer);
        console.log('Notifications:', this.notifications.map(n => ({
            id: n.id,
            type: n.type,
            title: n.title,
            age: Date.now() - n.timestamp
        })));
    }
}