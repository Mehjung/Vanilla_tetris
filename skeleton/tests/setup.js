/**
 * Test Setup
 * 
 * Global setup for Jest tests
 * - Mock global objects
 * - Setup test utilities
 * - Configure test environment
 */

// Set test environment
if (typeof process !== 'undefined') {
    process.env.NODE_ENV = 'test';
}

// Simple mock implementations without jest.fn() for setup
const createMockFunction = (defaultBehavior) => {
    const mockFn = (...args) => {
        if (typeof defaultBehavior === 'function') {
            return defaultBehavior(...args);
        }
        return defaultBehavior;
    };
    mockFn.mockClear = () => {};
    mockFn.mockImplementation = (impl) => {
        Object.setPrototypeOf(mockFn, impl);
    };
    return mockFn;
};

// Mock localStorage for tests
const localStorageMock = {
    data: {},
    getItem: createMockFunction(key => localStorageMock.data[key] || null),
    setItem: createMockFunction((key, value) => {
        localStorageMock.data[key] = value;
    }),
    removeItem: createMockFunction(key => {
        delete localStorageMock.data[key];
    }),
    clear: createMockFunction(() => {
        localStorageMock.data = {};
    })
};

// Define localStorage globally
Object.defineProperty(global, 'localStorage', {
    value: localStorageMock
});

// Mock console methods to reduce test noise
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;

global.console = {
    ...console,
    log: createMockFunction(originalConsoleLog),
    warn: createMockFunction(originalConsoleWarn), 
    error: createMockFunction(originalConsoleError)
};

// Test utilities
global.TestUtils = {
    // Reset all mocks
    resetAllMocks: () => {
        localStorageMock.data = {};
        
        // Reset console mocks (simple reset)
        if (console.log.mockClear) {
            console.log.mockClear();
            console.warn.mockClear();
            console.error.mockClear();
        }
    },
    
    // Get localStorage mock data
    getLocalStorageData: () => ({ ...localStorageMock.data }),
    
    // Set localStorage mock data
    setLocalStorageData: (data) => {
        localStorageMock.data = { ...data };
    },

    // Create mock function helper
    createMockFunction
};