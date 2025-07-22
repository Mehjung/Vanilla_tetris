/**
 * ConfigManager.test.js
 * 
 * Tests für ConfigManager
 * - Default Configuration loading
 * - Environment Overrides
 * - Validation
 * - Runtime Updates
 */

import ConfigManager from '../core/ConfigManager.js';

describe('ConfigManager', () => {
    let configManager;

    beforeEach(() => {
        // Clear localStorage
        if (typeof localStorage !== 'undefined') {
            localStorage.clear();
        }
        
        // Clear environment variables (Node.js)
        if (typeof process !== 'undefined') {
            Object.keys(process.env)
                .filter(key => key.startsWith('TETRIS_'))
                .forEach(key => delete process.env[key]);
        }

        configManager = new ConfigManager();
    });

    describe('Default Configuration', () => {
        test('should load default configuration', async () => {
            const config = await configManager.loadConfig();
            
            expect(config).toBeDefined();
            expect(config.game).toBeDefined();
            expect(config.game.boardWidth).toBe(10);
            expect(config.game.boardHeight).toBe(20);
            expect(config.rendering).toBeDefined();
            expect(config.audio).toBeDefined();
        });

        test('should contain all required fields', async () => {
            await configManager.loadConfig();
            
            const requiredFields = [
                'game.boardWidth',
                'game.boardHeight',
                'game.fallSpeed',
                'rendering.canvasId',
                'audio.enabled'
            ];

            for (const field of requiredFields) {
                const value = configManager.getNestedValue(configManager.config, field);
                expect(value).toBeDefined();
                expect(value).not.toBeNull();
            }
        });

        test('should validate board dimensions', async () => {
            // Test with invalid config
            configManager.config = configManager.getDefaultConfig();
            configManager.config.game.boardWidth = 5; // Too small

            await expect(async () => {
                configManager.validateConfig();
            }).rejects.toThrow('boardWidth must be between 8 and 20');
        });
    });

    describe('Environment Overrides', () => {
        test('should merge environment variables', async () => {
            // Mock environment variables (Node.js)
            if (typeof process !== 'undefined') {
                process.env.TETRIS_GAME_BOARDWIDTH = '12';
                process.env.TETRIS_AUDIO_ENABLED = 'false';
            }

            await configManager.loadConfig();

            if (typeof process !== 'undefined') {
                // Environment variables are mapped to lowercase keys, then merged deep
                expect(configManager.config.game.boardwidth).toBe(12);
                expect(configManager.config.audio.enabled).toBe(false);
            }
        });

        test('should load from localStorage', async () => {
            // Mock localStorage
            if (typeof localStorage !== 'undefined') {
                const overrides = {
                    game: {
                        fallSpeed: 500
                    },
                    audio: {
                        volume: 0.5
                    }
                };
                localStorage.setItem('tetris_config', JSON.stringify(overrides));
            }

            await configManager.loadConfig();

            if (typeof localStorage !== 'undefined') {
                expect(configManager.config.game.fallSpeed).toBe(500);
                expect(configManager.config.audio.volume).toBe(0.5);
            }
        });
    });

    describe('System Configuration', () => {
        test('should return system-specific config', async () => {
            await configManager.loadConfig();

            const gameConfig = configManager.getSystemConfig('game');
            expect(gameConfig).toBeDefined();
            expect(gameConfig.boardWidth).toBe(10);
            expect(gameConfig.boardHeight).toBe(20);

            const renderingConfig = configManager.getSystemConfig('rendering');
            expect(renderingConfig).toBeDefined();
            expect(renderingConfig.canvasId).toBe('tetris-canvas');
        });

        test('should return empty object for unknown system', async () => {
            await configManager.loadConfig();

            const unknownConfig = configManager.getSystemConfig('unknown');
            expect(unknownConfig).toEqual({});
        });

        test('should throw error if not initialized', () => {
            expect(() => {
                configManager.getSystemConfig('game');
            }).toThrow('ConfigManager not initialized');
        });
    });

    describe('Runtime Updates', () => {
        beforeEach(async () => {
            await configManager.loadConfig();
        });

        test('should update configuration values', () => {
            configManager.updateConfig('game.boardWidth', 12);
            
            expect(configManager.config.game.boardWidth).toBe(12);
        });

        test('should validate updates', () => {
            expect(() => {
                configManager.updateConfig('game.boardWidth', 25); // Too large
            }).toThrow('Config update failed');
        });

        test('should rollback on validation failure', () => {
            const originalValue = configManager.config.game.boardWidth;
            
            try {
                configManager.updateConfig('game.boardWidth', 25);
            } catch (error) {
                // Expected error
            }

            expect(configManager.config.game.boardWidth).toBe(originalValue);
        });

        test('should persist to localStorage on update', () => {
            if (typeof localStorage !== 'undefined') {
                configManager.updateConfig('game.fallSpeed', 800);
                
                const stored = localStorage.getItem('tetris_config');
                expect(stored).toBeDefined();
                
                const parsed = JSON.parse(stored);
                expect(parsed).toBeDefined();
            }
        });
    });

    describe('Utility Methods', () => {
        test('should get nested values correctly', () => {
            const testObj = {
                a: {
                    b: {
                        c: 'value'
                    }
                }
            };

            const value = configManager.getNestedValue(testObj, 'a.b.c');
            expect(value).toBe('value');

            const undefinedValue = configManager.getNestedValue(testObj, 'a.b.d');
            expect(undefinedValue).toBeUndefined();
        });

        test('should set nested values correctly', () => {
            const testObj = {};

            configManager.setNestedValue(testObj, 'a.b.c', 'value');
            expect(testObj.a.b.c).toBe('value');
        });

        test('should deep merge objects', () => {
            const target = {
                a: { x: 1, y: 2 },
                b: 'original'
            };

            const source = {
                a: { y: 3, z: 4 },
                c: 'new'
            };

            const result = configManager.deepMerge(target, source);
            
            expect(result.a.x).toBe(1);
            expect(result.a.y).toBe(3);
            expect(result.a.z).toBe(4);
            expect(result.b).toBe('original');
            expect(result.c).toBe('new');
        });

        test('should parse environment values', () => {
            expect(configManager.parseEnvValue('true')).toBe(true);
            expect(configManager.parseEnvValue('false')).toBe(false);
            expect(configManager.parseEnvValue('123')).toBe(123);
            expect(configManager.parseEnvValue('"string"')).toBe('string');
            expect(configManager.parseEnvValue('plain')).toBe('plain');
        });
    });

    describe('Error Handling', () => {
        test('should handle localStorage errors gracefully', async () => {
            // Mock localStorage to throw error
            if (typeof localStorage !== 'undefined') {
                const originalGetItem = localStorage.getItem;
                localStorage.getItem = () => {
                    throw new Error('Storage error');
                };

                // Should not throw, just log warning
                await expect(configManager.loadConfig()).resolves.toBeDefined();

                localStorage.getItem = originalGetItem;
            }
        });

        test('should handle invalid JSON in localStorage', async () => {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('tetris_config', 'invalid json');

                // Should not throw, just use defaults
                await expect(configManager.loadConfig()).resolves.toBeDefined();
            }
        });
    });
});