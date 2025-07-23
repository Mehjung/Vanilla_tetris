/**
 * CanvasRenderer.js
 * 
 * Phase 4: Pure Canvas Rendering System
 * - Separation of concerns: pure rendering only
 * - No theme logic, no coordinate calculation
 * - Works with render queue system
 * - Clean rendering pipeline
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class CanvasRenderer extends IGameSystem {
    constructor() {
        super('CanvasRenderer', ['ThemeApplier', 'CoordinatesCalculator']);
        
        // Canvas references
        this.canvas = null;
        this.ctx = null;
        this.canvasWidth = 400;
        this.canvasHeight = 800;
        
        // Render queue
        this.renderQueue = [];
        this.animationFrameId = null;
        
        // Performance tracking
        this.renderStats = {
            framesRendered: 0,
            lastFrameTime: 0,
            averageFrameTime: 0
        };
    }

    async onInitialize() {
        console.log('🎨 CanvasRenderer: Initializing pure rendering system...');
        
        // Get canvas element
        this.canvas = document.getElementById('game-canvas');
        if (!this.canvas) {
            // In test environment, create a mock canvas if none exists
            if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
                console.warn('CanvasRenderer: Using mock canvas for testing');
                this.canvas = {
                    width: 400,
                    height: 800,
                    style: {},
                    getContext: () => ({
                        clearRect: () => {},
                        fillRect: () => {},
                        strokeRect: () => {},
                        save: () => {},
                        restore: () => {},
                        scale: () => {},
                        fillText: () => {},
                        drawImage: () => {}
                    })
                };
                this.ctx = this.canvas.getContext('2d');
            } else {
                throw new Error('CanvasRenderer: Game canvas element not found');
            }
        } else {
            this.ctx = this.canvas.getContext('2d');
            if (!this.ctx) {
                throw new Error('CanvasRenderer: Could not get 2D rendering context');
            }
        }
        
        this.setupCanvas();
        this.startRenderLoop();
    }

    async onStart() {
        console.log('🎨 CanvasRenderer: Started rendering loop');
        this.isRendering = true;
    }

    async onStop() {
        console.log('🎨 CanvasRenderer: Stopped rendering loop');
        this.isRendering = false;
        
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    async onDestroy() {
        await this.onStop();
        
        // Clear canvas
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        }
        
        // Clear references
        this.canvas = null;
        this.ctx = null;
        this.renderQueue = [];
    }

    setupCanvas() {
        // Set canvas size
        this.canvas.width = this.canvasWidth;
        this.canvas.height = this.canvasHeight;
        
        // Configure context
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.textBaseline = 'top';
        
        // Handle high DPI displays
        const dpr = window.devicePixelRatio || 1;
        if (dpr > 1) {
            this.canvas.width = this.canvasWidth * dpr;
            this.canvas.height = this.canvasHeight * dpr;
            this.ctx.scale(dpr, dpr);
            this.canvas.style.width = this.canvasWidth + 'px';
            this.canvas.style.height = this.canvasHeight + 'px';
        }
    }

    startRenderLoop() {
        const render = (timestamp) => {
            if (!this.isRendering) return;
            
            const frameStartTime = performance.now();
            
            // Clear canvas
            this.clearCanvas();
            
            // Process render queue
            this.processRenderQueue();
            
            // Update performance stats
            this.updateRenderStats(frameStartTime);
            
            // Schedule next frame
            this.animationFrameId = requestAnimationFrame(render);
        };
        
        this.animationFrameId = requestAnimationFrame(render);
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
    }

    processRenderQueue() {
        // Process all queued render operations
        for (const operation of this.renderQueue) {
            try {
                this.executeRenderOperation(operation);
            } catch (error) {
                console.error('CanvasRenderer: Error executing render operation:', error, operation);
            }
        }
        
        // Clear queue after processing
        this.renderQueue = [];
    }

    executeRenderOperation(operation) {
        const { type, data } = operation;
        
        switch (type) {
            case 'fillRect':
                this.drawFilledRectangle(data);
                break;
            case 'strokeRect':
                this.drawStrokeRectangle(data);
                break;
            case 'fillCircle':
                this.drawFilledCircle(data);
                break;
            case 'drawImage':
                this.drawImage(data);
                break;
            case 'fillText':
                this.drawText(data);
                break;
            case 'drawPath':
                this.drawPath(data);
                break;
            default:
                console.warn('CanvasRenderer: Unknown render operation type:', type);
        }
    }

    // Pure rendering methods - no theme or coordinate logic

    drawFilledRectangle({ x, y, width, height, color, alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = alpha;
        this.ctx.fillRect(x, y, width, height);
        this.ctx.restore();
    }

    drawStrokeRectangle({ x, y, width, height, color, lineWidth = 1, alpha = 1 }) {
        this.ctx.save();
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = lineWidth;
        this.ctx.globalAlpha = alpha;
        this.ctx.strokeRect(x, y, width, height);
        this.ctx.restore();
    }

    drawFilledCircle({ x, y, radius, color, alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = alpha;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
    }

    drawImage({ image, sx = 0, sy = 0, sWidth, sHeight, dx, dy, dWidth, dHeight, alpha = 1 }) {
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        
        if (sWidth !== undefined && sHeight !== undefined && dWidth !== undefined && dHeight !== undefined) {
            this.ctx.drawImage(image, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
        } else {
            this.ctx.drawImage(image, dx, dy);
        }
        
        this.ctx.restore();
    }

    drawText({ text, x, y, color, font = '14px Arial', textAlign = 'left', alpha = 1 }) {
        this.ctx.save();
        this.ctx.fillStyle = color;
        this.ctx.font = font;
        this.ctx.textAlign = textAlign;
        this.ctx.globalAlpha = alpha;
        this.ctx.fillText(text, x, y);
        this.ctx.restore();
    }

    drawPath({ points, color, lineWidth = 1, fill = false, closed = false, alpha = 1 }) {
        if (points.length === 0) return;
        
        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        
        if (fill) {
            this.ctx.fillStyle = color;
        } else {
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = lineWidth;
        }
        
        this.ctx.beginPath();
        this.ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i].x, points[i].y);
        }
        
        if (closed) {
            this.ctx.closePath();
        }
        
        if (fill) {
            this.ctx.fill();
        } else {
            this.ctx.stroke();
        }
        
        this.ctx.restore();
    }

    // Public API for queueing render operations

    queueFillRect(x, y, width, height, color, alpha = 1) {
        this.renderQueue.push({
            type: 'fillRect',
            data: { x, y, width, height, color, alpha }
        });
    }

    queueStrokeRect(x, y, width, height, color, lineWidth = 1, alpha = 1) {
        this.renderQueue.push({
            type: 'strokeRect',
            data: { x, y, width, height, color, lineWidth, alpha }
        });
    }

    queueFillCircle(x, y, radius, color, alpha = 1) {
        this.renderQueue.push({
            type: 'fillCircle',
            data: { x, y, radius, color, alpha }
        });
    }

    queueImage(image, dx, dy, dWidth, dHeight, alpha = 1) {
        this.renderQueue.push({
            type: 'drawImage',
            data: { image, dx, dy, dWidth, dHeight, alpha }
        });
    }

    queueText(text, x, y, color, font, textAlign, alpha = 1) {
        this.renderQueue.push({
            type: 'fillText',
            data: { text, x, y, color, font, textAlign, alpha }
        });
    }

    queuePath(points, color, lineWidth = 1, fill = false, closed = false, alpha = 1) {
        this.renderQueue.push({
            type: 'drawPath',
            data: { points, color, lineWidth, fill, closed, alpha }
        });
    }

    // High-level rendering methods for game objects
    // These use ThemeApplier and CoordinatesCalculator

    async renderGameBoard(boardData) {
        const themeApplier = this.getDependency('ThemeApplier');
        const coordsCalc = this.getDependency('CoordinatesCalculator');
        
        for (let row = 0; row < boardData.length; row++) {
            for (let col = 0; col < boardData[row].length; col++) {
                const cell = boardData[row][col];
                if (cell && cell.type === 'FILLED') {
                    const coords = coordsCalc.getCellCoordinates(col, row);
                    const color = themeApplier.getCellColor(cell.piece, cell.color);
                    
                    this.queueFillRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        color
                    );
                    
                    // Add border
                    const borderColor = themeApplier.getCellBorderColor(cell.piece);
                    this.queueStrokeRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        borderColor, 1
                    );
                }
            }
        }
    }

    async renderPiece(piece, position, alpha = 1) {
        if (!piece) return;
        
        const themeApplier = this.getDependency('ThemeApplier');
        const coordsCalc = this.getDependency('CoordinatesCalculator');
        
        const shape = piece.getCurrentShape();
        const color = themeApplier.getPieceColor(piece.type, piece.color);
        const borderColor = themeApplier.getPieceBorderColor(piece.type);
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const coords = coordsCalc.getCellCoordinates(
                        position.x + col,
                        position.y + row
                    );
                    
                    this.queueFillRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        color, alpha
                    );
                    
                    this.queueStrokeRect(
                        coords.x, coords.y,
                        coords.width, coords.height,
                        borderColor, 1, alpha
                    );
                }
            }
        }
    }

    async renderParticleEffect(particles) {
        const themeApplier = this.getDependency('ThemeApplier');
        
        for (const particle of particles) {
            const color = themeApplier.getParticleColor(particle.type, particle.color);
            
            if (particle.shape === 'circle') {
                this.queueFillCircle(
                    particle.x, particle.y,
                    particle.size,
                    color, particle.alpha
                );
            } else {
                this.queueFillRect(
                    particle.x, particle.y,
                    particle.size, particle.size,
                    color, particle.alpha
                );
            }
        }
    }

    updateRenderStats(frameStartTime) {
        const frameTime = performance.now() - frameStartTime;
        this.renderStats.framesRendered++;
        this.renderStats.lastFrameTime = frameTime;
        
        // Calculate rolling average
        const alpha = 0.1;
        this.renderStats.averageFrameTime = 
            this.renderStats.averageFrameTime * (1 - alpha) + frameTime * alpha;
    }

    // Utility methods

    getCanvasImageData() {
        return this.ctx.getImageData(0, 0, this.canvasWidth, this.canvasHeight);
    }

    putCanvasImageData(imageData, x = 0, y = 0) {
        this.ctx.putImageData(imageData, x, y);
    }

    saveCanvasState() {
        this.ctx.save();
    }

    restoreCanvasState() {
        this.ctx.restore();
    }

    getRenderStats() {
        return { ...this.renderStats };
    }

    clearRenderQueue() {
        this.renderQueue = [];
    }

    getQueueLength() {
        return this.renderQueue.length;
    }
}

export default CanvasRenderer;