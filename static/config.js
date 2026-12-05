// static/config.js
window.canvas = document.getElementById('gameCanvas');
window.ctx = window.canvas.getContext('2d');

window.GRAVITY = 0.55;
window.GROUND_Y = 730; 
window.WORLD_WIDTH = 18000; 
window.FIRE_RATE_INTERVAL = 150; 
window.ENEMY_FIRE_INTERVAL = 1900; 

window.gameScore = 0;
window.currentLevel = 1;
window.maxLevelUnlocked = 1; 
window.selectedDifficulty = "hard"; 
window.playerSkinColor = "#3b82f6"; // 🎨 NEW: Dynamic structural skin uniform color tracker
window.cameraX = 0;
window.lastFireTime = 0;
window.localWeapon = "normal";
window.localHealth = 1000; 
window.isDead = false;
window.livesRemaining = 2; 
window.lastDamageTime = 0; 
window.isPaused = false; 
window.isSessionStarted = false; 
window.bossDeathAnimationTimer = 0;
window.stageCleared = false;
window.bossLastFireTime = 0;

window.staticScenery = {
    trees: Array.from({length: 250}, (_, i) => ({ x: i * 110 + Math.random() * 40, height: 260 + Math.random() * 120, width: 70 + Math.random() * 30 })),
    grass: Array.from({length: 800}, () => ({ x: Math.random() * window.WORLD_WIDTH, size: 10 + Math.random() * 12 })),
    obstacles: Array.from({length: 45}, (_, i) => ({
        x: 1200 + (i * 450) + Math.random() * 150,
        type: i % 2 === 0 ? "box" : "barrel",
        w: i % 2 === 0 ? 80 : 50, 
        h: i % 2 === 0 ? 80 : 80
    }))
};

window.platforms = Array.from({length: 30}, (_, i) => ({
    x: 600 + (i * 650),
    y: i % 2 === 0 ? 530 : 420,
    w: 400 + Math.random() * 200,
    height: 20
}));

window.mapThemes = {
    green: { bg: "#030a05", plat: "#16a34a", forest: "#041407", grass: "#15803d" },
    blue:  { bg: "#020714", plat: "#0284c7", forest: "#010e21", grass: "#0369a1" },
    red:   { bg: "#0f0002", plat: "#dc2626", forest: "#1f0104", grass: "#991b1b" }
};

window.getActiveTheme = function(level) {
    if (level <= 10) return window.mapThemes.green;
    if (level <= 20) return window.mapThemes.blue;
    return window.mapThemes.red;
};

// HTML5 Fallback Audio Mixer Channel Matrix
window.AudioEngine = {
    audioElement: null,
    ctx: null,

    init() { 
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    playLaser() {
        if (!this.ctx) return;
        let time = this.ctx.currentTime;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        // 🚀 UPGRADE: Specialized beefed-up synthesizer frequencies for pickup spread configurations
        if (window.localWeapon === "triple" || window.localWeapon === "spread") {
            osc.frequency.setValueAtTime(1100, time);
            osc.frequency.exponentialRampToValueAtTime(140, time + 0.15);
            gain.gain.setValueAtTime(0.06, time);
        } else {
            osc.frequency.setValueAtTime(740, time);
            osc.frequency.exponentialRampToValueAtTime(240, time + 0.09);
            gain.gain.setValueAtTime(0.02, time);
        }

        gain.gain.linearRampToValueAtTime(0.001, time + 0.14);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.14);
    },

    playExplosion() {
        if (!this.ctx) return;
        let time = this.ctx.currentTime;
        let rumbleOsc = this.ctx.createOscillator();
        let rumbleGain = this.ctx.createGain();
        rumbleOsc.type = 'triangle';
        rumbleOsc.frequency.setValueAtTime(150, time);
        rumbleOsc.frequency.linearRampToValueAtTime(30, time + 0.35);
        rumbleGain.gain.setValueAtTime(0.15, time);
        rumbleGain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
        rumbleOsc.connect(rumbleGain);
        rumbleGain.connect(this.ctx.destination);
        rumbleOsc.start(time);
        rumbleOsc.stop(time + 0.35);
    },

    playDamageImpact() {
        if (!this.ctx) return;
        let time = this.ctx.currentTime;
        let osc = this.ctx.createOscillator();
        let gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(280, time);
        osc.frequency.linearRampToValueAtTime(90, time + 0.07);
        gain.gain.setValueAtTime(0.08, time);
        gain.gain.linearRampToValueAtTime(0.001, time + 0.07);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.07);
    }
};

window.keys = {};
window.addEventListener('keydown', e => { 
    if (window.isSessionStarted && !window.isPaused) {
        window.keys[e.key.toLowerCase()] = true; 
    }
});
window.addEventListener('keyup', e => { 
    window.keys[e.key.toLowerCase()] = false; 
});

// Dynamic structural fullscreen responsive adjustments
window.resizeGameCanvasViewport = function() {
    if (window.canvas) {
        window.canvas.width = window.innerWidth;
        window.canvas.height = window.innerHeight;
        if (window.isSessionStarted && typeof window.renderGameFrame === 'function') {
            window.renderGameFrame();
        }
    }
};
window.addEventListener('resize', window.resizeGameCanvasViewport);
window.addEventListener('DOMContentLoaded', window.resizeGameCanvasViewport);
