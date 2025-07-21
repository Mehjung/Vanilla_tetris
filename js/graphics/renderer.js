/**
 * Tetris Deluxe - Advanced Renderer System
 * High-performance canvas rendering with themes and effects
 */

import eventSystem, { GAME_EVENTS } from "../core/eventSystem.js";
import gameState from "../core/gameState.js";

/**
 * Rendering configuration
 */
export const RENDER_CONFIG = {
  CELL_SIZE: 40, // Better fit: 10*40 = 400px width, 20*40 = 800px height
  BORDER_WIDTH: 2,
  GRID_ALPHA: 0.1,
  GHOST_ALPHA: 0.3,
  CLEARING_ALPHA: 0.7,
  ANIMATION_SPEED: 0.1,
  OFFSET_X: 0, // No offset needed - perfect fit
  OFFSET_Y: 0, // No offset needed - perfect fit

  // High refresh rate compensation
  get EFFECTIVE_ANIMATION_SPEED() {
    // Slower animations on high refresh rate to maintain same visual speed
    const currentFPS = performance?.now
      ? window.gameLoop?.currentFPS || 60
      : 60;
    return currentFPS > 90 ? this.ANIMATION_SPEED * 0.6 : this.ANIMATION_SPEED;
  },
};

/**
 * Color themes
 */
export const COLOR_THEMES = {
  classic: {
    background: "#000011",
    border: "#444444",
    grid: "#333333",
    ghost: "#666666",
  },
  dark: {
    background: "#1a1a1a",
    border: "#555555",
    grid: "#2a2a2a",
    ghost: "#777777",
  },
  neon: {
    background: "#0a0a0a",
    border: "#00ffff",
    grid: "#003333",
    ghost: "#00aaaa",
  },
};

/**
 * Advanced canvas renderer
 */
export class Renderer {
  constructor() {
    this.canvas = null;
    this.context = null;
    this.theme = "classic";
    this.animationFrame = 0;

    // Rendering state
    this.boardData = null;
    this.currentPiece = null;
    this.ghostPiece = null;
    this.holdPieceEnabled = true;
    this.nextPiecesCount = 3; // Default to 3 next pieces

    // Animation tracking
    this.animations = [];
    this.particles = [];
    
    // Setup event listeners for particle effects
    this.setupEventListeners();
  }
  /**
   * Setup event listeners for particle effects
   */
  setupEventListeners() {
    // Listen for hard drop events
    console.log('🔥 Setting up Hard Drop event listener...');
    console.log('🔥 setupEventListeners call #' + (window.rendererSetupCount = (window.rendererSetupCount || 0) + 1));
    console.log('🔥 GAME_EVENTS.PIECE_HARD_DROP =', GAME_EVENTS.PIECE_HARD_DROP);
    eventSystem.on(GAME_EVENTS.PIECE_HARD_DROP, (event) => {
      console.log('🚀 Hard drop event received:', event.data);
      
      // Use proper hard drop trail effect instead of test particles
      if (event.data?.piece && event.data?.startY !== undefined && event.data?.endY !== undefined) {
        this.addHardDropTrail(event.data.piece, event.data.startY, event.data.endY);
      }
    });
    
    // Listen for T-Spin events (if they exist)
    eventSystem.on(GAME_EVENTS.T_SPIN, (event) => {
      console.log('🌀 T-Spin event received:', event.data);
      this.addTSpinEffect(event.data.position);
    });
    
    // Listen for Perfect Clear events (if they exist)  
    eventSystem.on(GAME_EVENTS.PERFECT_CLEAR, () => {
      console.log('🌈 Perfect Clear event received');
      this.addPerfectClearEffect();
    });
    
    // Original event listeners
    eventSystem.on(GAME_EVENTS.THEME_CHANGE, (event) => {
      this.setTheme(event.data.theme);
    });

    eventSystem.on(GAME_EVENTS.LINE_CLEAR_START, (event) => {
      this.addClearAnimation(event.data.lines);
    });

    eventSystem.on(GAME_EVENTS.PIECE_LOCK, (event) => {
      this.addLockEffect(event.data.piece, event.data.position);
    });
  }

  /**
   * Initialize renderer
   */
  initialize() {
    this.canvas = document.getElementById("game-canvas");
    if (!this.canvas) {
      console.error("Game canvas not found");
      return false;
    }

    // Force canvas to be visible
    this.canvas.style.display = "block";
    this.canvas.style.visibility = "visible";
    this.canvas.style.opacity = "1";

    this.context = this.canvas.getContext("2d");
    this.setupCanvas();

    // Renderer initialized
    return true;
  }

  /**
   * Setup canvas properties
   */
  setupCanvas() {
    const dpr = window.devicePixelRatio || 1;

    // Force canvas size directly
    this.canvas.width = 400;
    this.canvas.height = 800;
    this.canvas.style.width = "400px";
    this.canvas.style.height = "800px";

    // Set pixel-perfect dimensions
    this.canvas.width = 400 * dpr;
    this.canvas.height = 800 * dpr;

    // Scale context to match display size
    this.context.scale(dpr, dpr);
    this.context.imageSmoothingEnabled = false;
    this.context.textBaseline = "top";

    // Canvas setup completed
  }



  /**
   * Set rendering theme
   */
  setTheme(themeName) {
    if (COLOR_THEMES[themeName]) {
      this.theme = themeName;
      // Theme updated
    }
  }

  /**
   * Main render method
   */
  render(deltaTime) {

    this.clear();
    this.updateAnimations(deltaTime);

    if (this.boardData) {
      this.renderBoard();
    } else {
      // Render a simple test pattern if no board data
      this.context.fillStyle = "#ff0000";
      this.context.fillRect(10, 10, 50, 50);
      this.context.fillStyle = "#ffffff";
      this.context.font = "16px Arial";
      this.context.fillText("No Board Data", 70, 30);
    }

    if (this.ghostPiece) {
      this.renderGhostPiece();
    }

    if (this.currentPiece) {
      this.renderCurrentPiece();
    }

    this.renderAnimations();
    this.renderParticles();

    this.animationFrame++;
  }

  /**
   * Clear canvas
   */
  clear() {
    const theme = COLOR_THEMES[this.theme];
    this.context.fillStyle = theme.background;

    // Get display size (not pixel size)
    const displayWidth = this.canvas.width / (window.devicePixelRatio || 1);
    const displayHeight = this.canvas.height / (window.devicePixelRatio || 1);

    this.context.fillRect(0, 0, displayWidth, displayHeight);

    // Always render a border to show canvas is working
    this.context.strokeStyle = "#00ff00";
    this.context.lineWidth = 2;
    this.context.strokeRect(1, 1, displayWidth - 2, displayHeight - 2);
  }

  /**
   * Reset renderer state and clear all canvases
   */
  reset() {
    // Resetting renderer state
    
    // Clear main game canvas
    this.clear();
    
    // Clear animations and particles
    this.animations = [];
    this.particles = [];
    
    // Clear hold canvas
    const holdCanvas = document.getElementById('hold-canvas');
    if (holdCanvas) {
      const holdCtx = holdCanvas.getContext('2d');
      holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
      // Hold canvas cleared
    }
    
    // Clear next piece canvases
    for (let i = 0; i < 3; i++) {
      const nextCanvas = document.getElementById(`next-${i + 1}`);
      if (nextCanvas) {
        const nextCtx = nextCanvas.getContext('2d');
        nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
        // Next canvas cleared
      }
    }
    
    // Reset internal state
    this.boardData = null;
    this.currentPiece = null;
    this.ghostPiece = null;
    this.heldPiece = null;
    this.nextPieces = [];
    
    // Force clear next pieces display by updating with empty array
    this.updateNextPieces([]);
    
    // Renderer reset complete
  }

  /**
   * Render game board
   */
  renderBoard() {
    const { grid, width, height } = this.boardData;
    const theme = COLOR_THEMES[this.theme];
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const offsetX = RENDER_CONFIG.OFFSET_X;
    const offsetY = RENDER_CONFIG.OFFSET_Y;

    // Save context and translate to board position
    this.context.save();
    this.context.translate(offsetX, offsetY);

    // Render grid lines
    this.context.strokeStyle = theme.grid;
    this.context.globalAlpha = RENDER_CONFIG.GRID_ALPHA;
    this.context.lineWidth = 1;

    // Vertical lines
    for (let x = 0; x <= width; x++) {
      this.context.beginPath();
      this.context.moveTo(x * cellSize, 0);
      this.context.lineTo(x * cellSize, height * cellSize);
      this.context.stroke();
    }

    // Horizontal lines
    for (let y = 0; y <= height; y++) {
      this.context.beginPath();
      this.context.moveTo(0, y * cellSize);
      this.context.lineTo(width * cellSize, y * cellSize);
      this.context.stroke();
    }

    this.context.globalAlpha = 1.0;

    // Render filled cells
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const cell = grid[row][col];
        if (cell.type === 1) {
          // FILLED
          this.renderCell(col, row, cell.color, 1.0);
        } else if (cell.type === 4) {
          // CLEARING
          const alpha = RENDER_CONFIG.CLEARING_ALPHA;
          this.renderCell(col, row, cell.color, alpha);
        }
      }
    }

    // Render board border
    this.context.strokeStyle = theme.border;
    this.context.lineWidth = RENDER_CONFIG.BORDER_WIDTH;
    this.context.strokeRect(
      -RENDER_CONFIG.BORDER_WIDTH / 2,
      -RENDER_CONFIG.BORDER_WIDTH / 2,
      width * cellSize + RENDER_CONFIG.BORDER_WIDTH,
      height * cellSize + RENDER_CONFIG.BORDER_WIDTH
    );

    // Restore context
    this.context.restore();
  }

  /**
   * Render ghost piece
   */
  renderGhostPiece() {
    if (!this.ghostPiece) return;

    const { shape, position, color } = this.ghostPiece;
    const theme = COLOR_THEMES[this.theme];
    const offsetX = RENDER_CONFIG.OFFSET_X;
    const offsetY = RENDER_CONFIG.OFFSET_Y;

    // Save context and translate to board position
    this.context.save();
    this.context.translate(offsetX, offsetY);

    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col] === 1) {
          const x = position.x + col;
          const y = position.y + row;
          this.renderCell(x, y, theme.ghost, RENDER_CONFIG.GHOST_ALPHA);
        }
      }
    }

    this.context.restore();
  }

  /**
   * Render current piece
   */
  renderCurrentPiece() {
    if (!this.currentPiece) return;

    const { shape, position, color } = this.currentPiece;
    const offsetX = RENDER_CONFIG.OFFSET_X;
    const offsetY = RENDER_CONFIG.OFFSET_Y;

    // Save context and translate to board position
    this.context.save();
    this.context.translate(offsetX, offsetY);

    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col] === 1) {
          const x = position.x + col;
          const y = position.y + row;
          this.renderCell(x, y, color, 1.0);
        }
      }
    }

    this.context.restore();
  }

  /**
   * Render individual cell
   */
  renderCell(x, y, color, alpha = 1.0) {
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const pixelX = x * cellSize;
    const pixelY = y * cellSize;

    this.context.globalAlpha = alpha;

    // Fill cell - full size for perfect canvas utilization
    this.context.fillStyle = color;
    this.context.fillRect(pixelX, pixelY, cellSize, cellSize);

    // Add subtle border effect
    this.context.strokeStyle = "rgba(255, 255, 255, 0.2)";
    this.context.lineWidth = 1;
    this.context.strokeRect(pixelX, pixelY, cellSize, cellSize);

    this.context.globalAlpha = 1.0;
  }

  /**
   * Update animations
   */
  updateAnimations(deltaTime) {
    this.animations = this.animations.filter((animation) => {
      animation.progress += deltaTime * RENDER_CONFIG.EFFECTIVE_ANIMATION_SPEED;
      return animation.progress < 1.0;
    });



    this.particles = this.particles.filter((particle) => {
      // Convert deltaTime from milliseconds to seconds for particle physics
      const deltaSeconds = deltaTime / 1000;
      particle.life -= deltaSeconds;
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vy += 0.5 * deltaSeconds; // Gravity
      return particle.life > 0;
    });


  }

  /**
   * Render animations
   */
  renderAnimations() {
    this.animations.forEach((animation) => {
      if (animation.type === "line_clear") {
        this.renderLineClearAnimation(animation);
      }
    });
  }

  /**
   * Render particles
   */
  renderParticles() {
    this.particles.forEach((particle) => {
      const alpha = particle.life / particle.maxLife;
      this.context.globalAlpha = alpha;
      
      // Special rendering for different particle types
      if (particle.glow) {
        // Glowing effect for T-Spin center burst
        this.context.shadowBlur = 20;
        this.context.shadowColor = particle.color;
      }
      
      if (particle.explosion) {
        // Flickering effect for Tetris explosion
        const flicker = Math.sin(Date.now() * 0.01) * 0.3 + 0.7;
        this.context.globalAlpha = alpha * flicker;
      }
      
      if (particle.sparkle) {
        // Twinkling effect for sparkles
        const twinkle = Math.sin(Date.now() * 0.02 + particle.x * 0.1) * 0.5 + 0.5;
        this.context.globalAlpha = alpha * twinkle;
      }
      
      if (particle.rainbow) {
        // Shifting rainbow colors
        const hueShift = (Date.now() * 0.1) % 360;
        const baseHue = parseFloat(particle.color.match(/\d+/)[0]);
        particle.color = `hsl(${(baseHue + hueShift) % 360}, 100%, 70%)`;
      }
      
      // Use the particle's actual color
      this.context.fillStyle = particle.color;
      
      if (particle.spin) {
        // Rotating squares for T-Spin
        this.context.save();
        this.context.translate(particle.x, particle.y);
        this.context.rotate(Date.now() * 0.01);
        this.context.fillRect(-particle.size/2, -particle.size/2, particle.size, particle.size);
        this.context.restore();
      } else {
        // Normal circular particles - use actual size
        this.context.beginPath();
        this.context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        this.context.fill();
      }
      
      // Reset shadow
      this.context.shadowBlur = 0;
    });

    this.context.globalAlpha = 1.0;
  }

  /**
   * Render line clear animation
   */
  renderLineClearAnimation(animation) {
    const { lines, progress } = animation;
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const alpha = 1.0 - progress;

    this.context.globalAlpha = alpha;
    this.context.fillStyle = "#ffffff";

    lines.forEach((row) => {
      const y = row * cellSize;
      const width = this.boardData.width * cellSize;
      this.context.fillRect(0, y, width, cellSize);
    });

    this.context.globalAlpha = 1.0;
  }

  /**
   * Add line clear animation
   */
  addClearAnimation(lines, isSpecial = null) {
    this.animations.push({
      type: "line_clear",
      lines: lines,
      progress: 0,
      duration: 300,
    });

    // Check for special clears
    if (lines.length === 4) {
      // Tetris! (4-line clear)
      this.addTetrisExplosion(lines);
    } else if (isSpecial === 'tspin') {
      // T-Spin detected
      const centerRow = Math.floor(lines.reduce((sum, row) => sum + row, 0) / lines.length);
      this.addTSpinEffect({ x: 4, y: centerRow }); // Center of board
    } else if (isSpecial === 'perfect') {
      // Perfect Clear
      this.addPerfectClearEffect();
    }

    // Add regular particles for each cleared line
    lines.forEach((row) => {
      this.addLineClearParticles(row);
    });
  }

  /**
   * Add line clear particles
   */
  addLineClearParticles(row) {
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const y = row * cellSize + cellSize / 2;
    const width = this.boardData.width * cellSize;

    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: y,
        vx: (Math.random() - 0.5) * 200,
        vy: -Math.random() * 100 - 50,
        size: Math.random() * 3 + 1,
        color: `hsl(${Math.random() * 360}, 100%, 50%)`,
        life: 1.0,
        maxLife: 1.0,
      });
    }
  }

  /**
   * Add T-Spin particle effect
   */
  addTSpinEffect(position) {
    if (!gameState.getProperty('settings.particleEffects')) return;
    
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const centerX = (position.x + 1) * cellSize + cellSize / 2;
    const centerY = (position.y + 1) * cellSize + cellSize / 2;

    // Create spinning particles in a circular pattern
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const speed = 150 + Math.random() * 100;
      
      this.particles.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 4 + 2,
        color: `hsl(${300 + Math.random() * 60}, 100%, 70%)`, // Purple/Pink
        life: 1.5,
        maxLife: 1.5,
        spin: true
      });
    }

    // Add center burst
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: centerX + (Math.random() - 0.5) * 20,
        y: centerY + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 300,
        vy: (Math.random() - 0.5) * 300,
        size: Math.random() * 6 + 3,
        color: `hsl(${280 + Math.random() * 40}, 100%, 80%)`,
        life: 2.0,
        maxLife: 2.0,
        glow: true
      });
    }
  }

  /**
   * Add Tetris (4-line clear) explosion effect
   */
  addTetrisExplosion(clearedRows) {
    if (!gameState.getProperty('settings.particleEffects')) return;
    
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const width = this.boardData.width * cellSize;
    
    // Find center of cleared rows
    const minRow = Math.min(...clearedRows);
    const maxRow = Math.max(...clearedRows);
    const centerY = ((minRow + maxRow) / 2) * cellSize + cellSize / 2;
    const centerX = width / 2;

    // Main explosion burst
    for (let i = 0; i < 50; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 200 + Math.random() * 200;
      
      this.particles.push({
        x: centerX + (Math.random() - 0.5) * 40,
        y: centerY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 8 + 4,
        color: `hsl(${40 + Math.random() * 40}, 100%, ${60 + Math.random() * 30}%)`, // Gold/Orange
        life: 2.5,
        maxLife: 2.5,
        explosion: true
      });
    }

    // Secondary sparkles
    for (let i = 0; i < 30; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: centerY + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 150,
        vy: -Math.random() * 150 - 50,
        size: Math.random() * 3 + 1,
        color: `hsl(${50 + Math.random() * 20}, 100%, 80%)`,
        life: 3.0,
        maxLife: 3.0,
        sparkle: true
      });
    }
  }

  /**
   * Add Perfect Clear rainbow effect
   */
  addPerfectClearEffect() {
    if (!gameState.getProperty('settings.particleEffects')) return;
    
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const width = this.boardData.width * cellSize;
    const height = this.boardData.height * cellSize;

    // Rainbow cascade from top to bottom
    for (let y = 0; y < height; y += cellSize / 2) {
      for (let i = 0; i < 3; i++) {
        setTimeout(() => {
          this.particles.push({
            x: Math.random() * width,
            y: y,
            vx: (Math.random() - 0.5) * 100,
            vy: Math.random() * 50 + 25,
            size: Math.random() * 5 + 3,
            color: `hsl(${(y / height) * 360}, 100%, 70%)`, // Rainbow gradient
            life: 4.0,
            maxLife: 4.0,
            rainbow: true
          });
        }, y / cellSize * 50); // Cascade delay
      }
    }
  }

  /**
   * Add Hard Drop trail effect
   */
  addHardDropTrail(piece, startY, endY) {
    console.log('🎯 addHardDropTrail called with:', { piece: !!piece, startY, endY });
    if (!gameState.getProperty('settings.particleEffects')) {
      console.log('🚫 Particle effects disabled in settings');
      return;
    }
    console.log('✅ Particle effects enabled, creating trail...');
    
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const pieceData = piece.getRenderData();
    
    // Create fewer, smaller particles that look like a trail
    const dropDistance = endY - startY;
    const particleCount = Math.min(dropDistance * 2, 15); // Max 15 particles
    
    for (let i = 0; i < particleCount; i++) {
      const progress = i / particleCount;
      const y = startY + (dropDistance * progress);
      
      pieceData.shape.forEach((row, rowIndex) => {
        row.forEach((cell, colIndex) => {
          if (cell && Math.random() < 0.3) { // Only 30% chance per cell
            const x = (pieceData.position.x + colIndex) * cellSize + cellSize / 2;
            const trailY = (y + rowIndex) * cellSize + cellSize / 2;
            
            this.particles.push({
              x: x + (Math.random() - 0.5) * 8,
              y: trailY + (Math.random() - 0.5) * 4,
              vx: (Math.random() - 0.5) * 20,
              vy: Math.random() * 50 + 20, // Downward motion
              size: Math.random() * 1.5 + 0.5, // Much smaller: 0.5-2px
              color: `hsla(200, 80%, 70%, ${0.8 - progress * 0.6})`, // Fade as it goes down
              life: 1.5,
              maxLife: 1.5,
              trail: true
            });
          }
        });
      });
    }
  }

  /**
   * Add piece lock effect
   */
  addLockEffect(piece, position) {
    const cellSize = RENDER_CONFIG.CELL_SIZE;
    const shape = piece.getCurrentShape();

    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col] === 1) {
          const x = (position.x + col) * cellSize + cellSize / 2;
          const y = (position.y + row) * cellSize + cellSize / 2;

          // Add sparkle particles
          for (let i = 0; i < 3; i++) {
            this.particles.push({
              x: x,
              y: y,
              vx: (Math.random() - 0.5) * 100,
              vy: (Math.random() - 0.5) * 100,
              size: Math.random() * 2 + 1,
              color: piece.color,
              life: 0.5,
              maxLife: 0.5,
            });
          }
        }
      }
    }
  }

  /**
   * Update render data
   */
  updateBoardData(boardData) {
    this.boardData = boardData;
  }

  /**
   * Update current piece
   */
  updateCurrentPiece(piece) {
    this.currentPiece = piece;
  }

  /**
   * Update ghost piece
   */
  updateGhostPiece(ghostPiece) {
    this.ghostPiece = ghostPiece;
  }

    /**
     * Update hold piece display
     */
    updateHoldPiece(holdPiece) {
        const holdCanvas = document.getElementById('hold-canvas');
        if (!holdCanvas) {
            console.warn('⚠️ Hold canvas not found');
            return;
        }
        
        const ctx = holdCanvas.getContext('2d');
        const cellSize = 24; // Smaller cells for preview
        
        // Clear canvas
        ctx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
        
        if (!holdPiece) {
            // No hold piece
            return;
        }
        
        // Rendering hold piece
        
        // Get piece shape - handle both piece object and shape data
        let shape, pieceType;
        
        if (holdPiece.shapes) {
            // It's a piece with shapes array
            shape = holdPiece.shapes[0];
            pieceType = holdPiece.type;
        } else if (holdPiece.getCurrentShape) {
            // It's a piece object with methods
            shape = holdPiece.getCurrentShape();
            pieceType = holdPiece.type;
        } else {
            console.warn('⚠️ Invalid hold piece format:', holdPiece);
            return;
        }
        
        // Use theme colors or fallback
        const colors = {
            'I': '#00f0f0', // Cyan
            'O': '#f0f000', // Yellow  
            'T': '#a000f0', // Purple
            'S': '#00f000', // Green
            'Z': '#f00000', // Red
            'J': '#0000f0', // Blue
            'L': '#f0a000'  // Orange
        };
        
        let pieceColor = colors[pieceType] || '#ffffff';
        
        // If hold piece is disabled, gray out the piece
        if (!this.holdPieceEnabled) {
            pieceColor = '#666666'; // Gray color when disabled
        }
        
        // Calculate centering offset
        const offsetX = (holdCanvas.width - shape[0].length * cellSize) / 2;
        const offsetY = (holdCanvas.height - shape.length * cellSize) / 2;
        
        // Render piece
        shape.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (cell) {
                    const drawX = offsetX + x * cellSize;
                    const drawY = offsetY + y * cellSize;
                    
                    // Draw cell with border
                    ctx.fillStyle = pieceColor;
                    ctx.fillRect(drawX, drawY, cellSize - 1, cellSize - 1);
                    
                    // Add subtle border
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(drawX, drawY, cellSize - 1, cellSize - 1);
                }
            });
        });
        
        // Hold piece rendered
    }

    /**
     * Set hold piece enabled/disabled state
     */
    setHoldPieceEnabled(enabled) {
        this.holdPieceEnabled = enabled;
        
        // Update the hold piece display immediately to reflect the change
        // We need to trigger a re-render of the hold piece with the new state
        // This is handled automatically by the next render cycle
    }

    /**
     * Set next pieces count and update container visibility
     */
    setNextPiecesCount(count) {
        this.nextPiecesCount = count;
        
        // Update container visibility immediately
        this.updateNextPiecesContainerVisibility();
    }
    
    /**
     * Update next pieces container visibility based on count setting
     */
    updateNextPiecesContainerVisibility() {
        const count = this.nextPiecesCount !== undefined ? this.nextPiecesCount : (gameState.getProperty('settings.nextPiecesCount') || 3);
        
        const nextSection = document.querySelector('.next-section');
        
        // Always keep the main section visible (even for count=0)
        if (nextSection) {
            nextSection.style.display = 'block';
        }
        
        // Show/hide individual canvases based on count
        for (let i = 1; i <= 3; i++) {
            const canvas = document.getElementById(`next-${i}`);
            if (canvas) {
                if (count === 0) {
                    // For count=0, show only first canvas but keep it empty
                    if (i === 1) {
                        canvas.style.display = 'block';
                        // Clear the canvas to make it empty
                        const ctx = canvas.getContext('2d');
                        ctx.clearRect(0, 0, canvas.width, canvas.height);
                    } else {
                        canvas.style.display = 'none';
                    }
                } else if (count > 0 && i <= count) {
                    canvas.style.display = 'block';
                } else {
                    canvas.style.display = 'none';
                }
            }
        }
    }

    /**
     * Update next pieces display
     */
    updateNextPieces(nextPieces) {
        // Update container visibility first
        this.updateNextPiecesContainerVisibility();
        
        // Check if count is 0 - if so, don't render any pieces
        const count = this.nextPiecesCount !== undefined ? this.nextPiecesCount : (gameState.getProperty('settings.nextPiecesCount') || 3);
        
        if (count === 0) {
            // Don't render any pieces when count is 0, container visibility already handled
            return;
        }
        
        // Early return if no pieces to show
        if (!nextPieces || nextPieces.length === 0) {
            // Clear all canvases if no pieces to show
            for (let i = 1; i <= 3; i++) {
                const canvas = document.getElementById(`next-${i}`);
                if (canvas) {
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            }
            return;
        }
        
        const nextCanvases = [
            document.getElementById('next-1'),
            document.getElementById('next-2'),
            document.getElementById('next-3')
        ];
        
        // Updating next pieces
        
        nextCanvases.forEach((canvas, index) => {
            if (!canvas) {
                console.warn(`⚠️ Next canvas ${index + 1} not found`);
                return;
            }
            
            const ctx = canvas.getContext('2d');
            const cellSize = index === 0 ? 16 : 12; // Smaller for subsequent pieces
            
            // Clear canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            if (!nextPieces[index]) {
                // No next piece available
                return;
            }
            
            const piece = nextPieces[index];
            // Rendering next piece
            
            // Get piece shape - handle both piece object and shape data
            let shape, pieceType;
            
            if (piece.shapes) {
                shape = piece.shapes[0];
                pieceType = piece.type;
            } else if (piece.getCurrentShape) {
                shape = piece.getCurrentShape();
                pieceType = piece.type;
            } else {
                console.warn('⚠️ Invalid next piece format:', piece);
                return;
            }
            
            // Use theme colors
            const colors = {
                'I': '#00f0f0', // Cyan
                'O': '#f0f000', // Yellow  
                'T': '#a000f0', // Purple
                'S': '#00f000', // Green
                'Z': '#f00000', // Red
                'J': '#0000f0', // Blue
                'L': '#f0a000'  // Orange
            };
            
            const pieceColor = colors[pieceType] || '#ffffff';
            
            // Calculate centering offset
            const offsetX = (canvas.width - shape[0].length * cellSize) / 2;
            const offsetY = (canvas.height - shape.length * cellSize) / 2;
            
            // Render piece
            shape.forEach((row, y) => {
                row.forEach((cell, x) => {
                    if (cell) {
                        const drawX = offsetX + x * cellSize;
                        const drawY = offsetY + y * cellSize;
                        
                        // Draw cell
                        ctx.fillStyle = pieceColor;
                        ctx.fillRect(drawX, drawY, cellSize - 1, cellSize - 1);
                        
                        // Add border
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
                        ctx.lineWidth = 0.5;
                        ctx.strokeRect(drawX, drawY, cellSize - 1, cellSize - 1);
                    }
                });
            });
        });
        
        // Next pieces update completed
    }

  /**
   * Debug renderer
   */
  debug() {
    // Debug info available via browser dev tools
  }
}

// Create global instance
export const renderer = new Renderer();

// Global debug access
if (typeof window !== "undefined") {
  window.TetrisRenderer = renderer;
}

export default renderer;
