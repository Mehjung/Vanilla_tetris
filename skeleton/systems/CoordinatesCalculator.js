/**
 * CoordinatesCalculator.js
 * 
 * Phase 4: Coordinate Calculation System
 * - Pure coordinate/position logic
 * - Grid-to-pixel conversions
 * - Scaling and viewport management
 * - No rendering logic, just math
 */

import IGameSystem from '../interfaces/IGameSystem.js';

class CoordinatesCalculator extends IGameSystem {
    constructor() {
        super('CoordinatesCalculator', []);
        
        // Grid configuration
        this.gridConfig = {
            boardWidth: 10,
            boardHeight: 20,
            visibleHeight: 20,
            bufferHeight: 4, // Hidden rows at top
            cellSize: 30,
            borderWidth: 1
        };
        
        // Canvas/viewport configuration
        this.canvasConfig = {
            width: 400,
            height: 800,
            margin: {
                top: 50,
                bottom: 50,
                left: 50,
                right: 50
            }
        };
        
        // UI layout configuration
        this.layoutConfig = {
            gameBoard: {
                x: 50,
                y: 50,
                width: 300,
                height: 600
            },
            nextPieces: {
                x: 370,
                y: 50,
                width: 120,
                height: 200
            },
            holdPiece: {
                x: 370,
                y: 270,
                width: 120,
                height: 100
            },
            score: {
                x: 370,
                y: 390,
                width: 120,
                height: 150
            }
        };
        
        // Scale factor for high DPI displays
        this.scaleFactor = 1;
    }

    async onInitialize() {
        console.log('📐 CoordinatesCalculator: Initializing coordinate system...');
        
        this.loadConfiguration();
        this.calculateDimensions();
        this.setupViewport();
    }

    async onStart() {
        console.log('📐 CoordinatesCalculator: Coordinate system started');
    }

    async onDestroy() {
        // Nothing to clean up for pure calculation system
    }

    loadConfiguration() {
        // Load config from system config if available
        if (this.config) {
            if (this.config.board) {
                this.gridConfig = { ...this.gridConfig, ...this.config.board };
            }
            if (this.config.canvas) {
                this.canvasConfig = { ...this.canvasConfig, ...this.config.canvas };
            }
            if (this.config.layout) {
                this.layoutConfig = { ...this.layoutConfig, ...this.config.layout };
            }
        }
        
        // Detect high DPI displays
        this.scaleFactor = window.devicePixelRatio || 1;
    }

    calculateDimensions() {
        // Calculate actual board dimensions
        this.boardPixelWidth = this.gridConfig.boardWidth * this.gridConfig.cellSize;
        this.boardPixelHeight = this.gridConfig.visibleHeight * this.gridConfig.cellSize;
        
        // Update layout positions based on calculated dimensions
        this.layoutConfig.gameBoard.width = this.boardPixelWidth + (2 * this.gridConfig.borderWidth);
        this.layoutConfig.gameBoard.height = this.boardPixelHeight + (2 * this.gridConfig.borderWidth);
    }

    setupViewport() {
        // Calculate viewport scaling if needed
        const availableWidth = this.canvasConfig.width - this.canvasConfig.margin.left - this.canvasConfig.margin.right;
        const availableHeight = this.canvasConfig.height - this.canvasConfig.margin.top - this.canvasConfig.margin.bottom;
        
        // Ensure the board fits in the viewport
        const scaleX = availableWidth / this.layoutConfig.gameBoard.width;
        const scaleY = availableHeight / this.layoutConfig.gameBoard.height;
        
        if (scaleX < 1 || scaleY < 1) {
            const scale = Math.min(scaleX, scaleY);
            this.applyViewportScale(scale);
        }
    }

    applyViewportScale(scale) {
        this.gridConfig.cellSize = Math.floor(this.gridConfig.cellSize * scale);
        this.calculateDimensions();
    }

    // Core coordinate conversion methods

    /**
     * Convert grid coordinates to pixel coordinates
     */
    getCellCoordinates(gridX, gridY) {
        const boardStartX = this.layoutConfig.gameBoard.x + this.gridConfig.borderWidth;
        const boardStartY = this.layoutConfig.gameBoard.y + this.gridConfig.borderWidth;
        
        // Account for buffer rows (hidden rows at top)
        const adjustedY = gridY - this.gridConfig.bufferHeight;
        
        return {
            x: boardStartX + (gridX * this.gridConfig.cellSize),
            y: boardStartY + (adjustedY * this.gridConfig.cellSize),
            width: this.gridConfig.cellSize,
            height: this.gridConfig.cellSize
        };
    }

    /**
     * Convert pixel coordinates to grid coordinates
     */
    pixelToGrid(pixelX, pixelY) {
        const boardStartX = this.layoutConfig.gameBoard.x + this.gridConfig.borderWidth;
        const boardStartY = this.layoutConfig.gameBoard.y + this.gridConfig.borderWidth;
        
        const gridX = Math.floor((pixelX - boardStartX) / this.gridConfig.cellSize);
        const gridY = Math.floor((pixelY - boardStartY) / this.gridConfig.cellSize) + this.gridConfig.bufferHeight;
        
        return { x: gridX, y: gridY };
    }

    /**
     * Get the pixel bounds of the game board
     */
    getBoardBounds() {
        return {
            x: this.layoutConfig.gameBoard.x,
            y: this.layoutConfig.gameBoard.y,
            width: this.layoutConfig.gameBoard.width,
            height: this.layoutConfig.gameBoard.height
        };
    }

    /**
     * Get coordinates for a piece at a specific position
     */
    getPieceCoordinates(piece, position) {
        if (!piece) return [];
        
        const shape = piece.getCurrentShape();
        const coordinates = [];
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    coordinates.push(this.getCellCoordinates(
                        position.x + col,
                        position.y + row
                    ));
                }
            }
        }
        
        return coordinates;
    }

    // UI element positioning

    /**
     * Get coordinates for next piece preview
     */
    getNextPieceCoordinates(pieceIndex, piece) {
        const baseX = this.layoutConfig.nextPieces.x;
        const baseY = this.layoutConfig.nextPieces.y + (pieceIndex * 60);
        const previewSize = 20; // Smaller than main board cells
        
        if (!piece) return { x: baseX, y: baseY, size: previewSize };
        
        const shape = piece.getCurrentShape();
        const coordinates = [];
        
        // Center the piece in the preview area
        const shapeWidth = shape[0] ? shape[0].length : 0;
        const shapeHeight = shape.length;
        const offsetX = Math.floor((4 - shapeWidth) / 2) * previewSize;
        const offsetY = Math.floor((2 - shapeHeight) / 2) * previewSize;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    coordinates.push({
                        x: baseX + offsetX + (col * previewSize),
                        y: baseY + offsetY + (row * previewSize),
                        width: previewSize,
                        height: previewSize
                    });
                }
            }
        }
        
        return coordinates;
    }

    /**
     * Get coordinates for hold piece preview
     */
    getHoldPieceCoordinates(piece) {
        const baseX = this.layoutConfig.holdPiece.x;
        const baseY = this.layoutConfig.holdPiece.y;
        const previewSize = 20;
        
        if (!piece) return { x: baseX, y: baseY, size: previewSize };
        
        const shape = piece.getCurrentShape();
        const coordinates = [];
        
        // Center the piece in the hold area
        const shapeWidth = shape[0] ? shape[0].length : 0;
        const shapeHeight = shape.length;
        const offsetX = Math.floor((4 - shapeWidth) / 2) * previewSize;
        const offsetY = Math.floor((2 - shapeHeight) / 2) * previewSize;
        
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    coordinates.push({
                        x: baseX + offsetX + (col * previewSize),
                        y: baseY + offsetY + (row * previewSize),
                        width: previewSize,
                        height: previewSize
                    });
                }
            }
        }
        
        return coordinates;
    }

    /**
     * Get text positioning for score and stats
     */
    getScoreTextCoordinates() {
        const baseX = this.layoutConfig.score.x;
        const baseY = this.layoutConfig.score.y;
        
        return {
            score: { x: baseX, y: baseY },
            level: { x: baseX, y: baseY + 30 },
            lines: { x: baseX, y: baseY + 60 },
            time: { x: baseX, y: baseY + 90 },
            pieces: { x: baseX, y: baseY + 120 }
        };
    }

    // Viewport and scaling utilities

    /**
     * Convert coordinates to scaled coordinates
     */
    scaleCoordinates(coords, scale = this.scaleFactor) {
        return {
            x: coords.x * scale,
            y: coords.y * scale,
            width: coords.width * scale,
            height: coords.height * scale
        };
    }

    /**
     * Get viewport bounds
     */
    getViewportBounds() {
        return {
            x: 0,
            y: 0,
            width: this.canvasConfig.width,
            height: this.canvasConfig.height,
            scaleFactor: this.scaleFactor
        };
    }

    /**
     * Check if coordinates are within viewport
     */
    isInViewport(coords) {
        return coords.x >= 0 && 
               coords.y >= 0 && 
               coords.x + coords.width <= this.canvasConfig.width &&
               coords.y + coords.height <= this.canvasConfig.height;
    }

    /**
     * Clamp coordinates to viewport
     */
    clampToViewport(coords) {
        return {
            x: Math.max(0, Math.min(coords.x, this.canvasConfig.width - coords.width)),
            y: Math.max(0, Math.min(coords.y, this.canvasConfig.height - coords.height)),
            width: coords.width,
            height: coords.height
        };
    }

    // Animation and interpolation helpers

    /**
     * Interpolate between two coordinate sets
     */
    interpolateCoordinates(from, to, progress) {
        progress = Math.max(0, Math.min(1, progress));
        
        return {
            x: from.x + (to.x - from.x) * progress,
            y: from.y + (to.y - from.y) * progress,
            width: from.width + (to.width - from.width) * progress,
            height: from.height + (to.height - from.height) * progress
        };
    }

    /**
     * Calculate path between coordinates for animations
     */
    calculateAnimationPath(from, to, steps = 10) {
        const path = [];
        for (let i = 0; i <= steps; i++) {
            const progress = i / steps;
            path.push(this.interpolateCoordinates(from, to, progress));
        }
        return path;
    }

    // Configuration and recalibration

    /**
     * Update grid configuration
     */
    updateGridConfig(newConfig) {
        this.gridConfig = { ...this.gridConfig, ...newConfig };
        this.calculateDimensions();
    }

    /**
     * Update canvas configuration
     */
    updateCanvasConfig(newConfig) {
        this.canvasConfig = { ...this.canvasConfig, ...newConfig };
        this.setupViewport();
    }

    /**
     * Update layout configuration
     */
    updateLayoutConfig(newConfig) {
        this.layoutConfig = { ...this.layoutConfig, ...newConfig };
        this.calculateDimensions();
    }

    /**
     * Recalculate all coordinates (call after config changes)
     */
    recalculate() {
        this.calculateDimensions();
        this.setupViewport();
    }

    // Utility methods

    /**
     * Calculate distance between two points
     */
    calculateDistance(point1, point2) {
        const dx = point2.x - point1.x;
        const dy = point2.y - point1.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * Check if two rectangular areas overlap
     */
    doAreasOverlap(area1, area2) {
        return area1.x < area2.x + area2.width &&
               area1.x + area1.width > area2.x &&
               area1.y < area2.y + area2.height &&
               area1.y + area1.height > area2.y;
    }

    /**
     * Get center point of a coordinate set
     */
    getCenterPoint(coords) {
        return {
            x: coords.x + coords.width / 2,
            y: coords.y + coords.height / 2
        };
    }

    // Debug and status methods

    getSystemInfo() {
        return {
            gridConfig: { ...this.gridConfig },
            canvasConfig: { ...this.canvasConfig },
            layoutConfig: { ...this.layoutConfig },
            scaleFactor: this.scaleFactor,
            boardPixelWidth: this.boardPixelWidth,
            boardPixelHeight: this.boardPixelHeight
        };
    }

    debugDraw(ctx) {
        if (!ctx) return;
        
        ctx.save();
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        
        // Draw board bounds
        const boardBounds = this.getBoardBounds();
        ctx.strokeRect(boardBounds.x, boardBounds.y, boardBounds.width, boardBounds.height);
        
        // Draw UI area bounds
        ctx.strokeRect(this.layoutConfig.nextPieces.x, this.layoutConfig.nextPieces.y,
                      this.layoutConfig.nextPieces.width, this.layoutConfig.nextPieces.height);
        ctx.strokeRect(this.layoutConfig.holdPiece.x, this.layoutConfig.holdPiece.y,
                      this.layoutConfig.holdPiece.width, this.layoutConfig.holdPiece.height);
        ctx.strokeRect(this.layoutConfig.score.x, this.layoutConfig.score.y,
                      this.layoutConfig.score.width, this.layoutConfig.score.height);
        
        // Draw grid lines
        ctx.globalAlpha = 0.3;
        for (let x = 0; x <= this.gridConfig.boardWidth; x++) {
            const coords = this.getCellCoordinates(x, 0);
            ctx.moveTo(coords.x, boardBounds.y);
            ctx.lineTo(coords.x, boardBounds.y + boardBounds.height);
        }
        for (let y = 0; y <= this.gridConfig.visibleHeight; y++) {
            const coords = this.getCellCoordinates(0, y + this.gridConfig.bufferHeight);
            ctx.moveTo(boardBounds.x, coords.y);
            ctx.lineTo(boardBounds.x + boardBounds.width, coords.y);
        }
        ctx.stroke();
        
        ctx.restore();
    }
}

export default CoordinatesCalculator;