// static/engine.js

window.gameLoopId = null;

// ==========================================================================
// 🕹️ KEYBOARD INPUT & TACTICAL INTERFACE KEY ROUTERS
// ==========================================================================
window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' || e.key === 'esc' || e.keyCode === 27) {
        if (window.isSessionStarted && !window.isDead) {
            e.preventDefault();
            window.togglePlayPauseState();
        }
    }
    if (e.key === 'Enter') {
        if (window.isSessionStarted && !window.isDead && !window.isPaused) {
            const inputField = document.getElementById('chatInputField');
            if (document.activeElement === inputField) {
                window.triggerSubmitLocalChatMessage();
                inputField.blur();
            } else {
                inputField.focus();
                e.preventDefault();
            }
        }
    }
});

window.triggerSubmitLocalChatMessage = function() {
    const input = document.getElementById('chatInputField');
    const msgText = input.value.trim();
    if (msgText !== "" && window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: "broadcast_chat", text: msgText }));
        input.value = "";
    }
};

window.triggerShowMissionSelectMenu = function() {
    if (typeof window.dispatchActiveProfileSync === 'function') {
        window.dispatchActiveProfileSync();
    }
    window.selectedDifficulty = document.getElementById('gameDifficultySelect').value;
    window.playerSkinColor = document.getElementById('playerSkinSelect').value;
    document.getElementById('difficultyBadge').innerText = window.selectedDifficulty.toUpperCase();
    
    document.getElementById('mainMenuOverlay').style.display = 'none';
    document.getElementById('missionMenuOverlay').style.display = 'flex';
    window.generateLevelGridUI();
};

window.triggerShowMissionSelectMenuFromGameOver = function() {
    window.selectedDifficulty = document.getElementById('gameDifficultySelect').value;
    window.playerSkinColor = document.getElementById('playerSkinSelect').value;
    document.getElementById('difficultyBadge').innerText = window.selectedDifficulty.toUpperCase();
    
    document.getElementById('gameOverMenuOverlay').style.display = 'none';
    document.getElementById('missionMenuOverlay').style.display = 'flex';
    window.generateLevelGridUI();
};

window.triggerReturnToMainMenuHub = function() {
    document.getElementById('missionMenuOverlay').style.display = 'none';
    document.getElementById('mainMenuOverlay').style.display = 'flex';
};

window.triggerConnectToMultiplayerPool = function() {
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        if (typeof window.dispatchActiveProfileSync === 'function') {
            window.dispatchActiveProfileSync();
        }
        alert(`📡 MULTIPLAYER LOBBY LINKED!\nAccount Token Signature: ${window.myID}\nSync pipelines listening on active cluster loop.`);
        window.triggerShowMissionSelectMenu();
    } else {
        alert("❌ NODE CONNECT TIMEOUT: Verify Go main binary is running!");
    }
};

window.triggerOpenSuggestionModal = function() {
    document.getElementById('mainMenuOverlay').style.display = 'none';
    document.getElementById('suggestionMenuOverlay').style.display = 'flex';
    document.getElementById('suggestionTextArea').value = "";
    document.getElementById('suggestionTextArea').focus();
};

window.triggerSubmitUserFeedback = function() {
    const textZone = document.getElementById('suggestionTextArea');
    const userComment = textZone.value.trim();
    if (userComment === "") {
        alert("⚠️ Please type a request entry before transmitting!");
        return;
    }
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: "submit_suggestion", comment: userComment }));
        document.getElementById('suggestionMenuOverlay').style.display = 'none';
        document.getElementById('mainMenuOverlay').style.display = 'flex';
    } else {
        alert("❌ PIPELINE BREAK: Web-socket disconnected.");
    }
};

window.generateLevelGridUI = function() {
    const gridContainer = document.getElementById('levelGridContainer');
    gridContainer.innerHTML = ""; 

    for (let i = 1; i <= 30; i++) {
        const box = document.createElement('div');
        const isUnlocked = i <= window.maxLevelUnlocked;
        box.className = `level-box ${isUnlocked ? 'unlocked' : 'locked'}`;
        
        const num = document.createElement('div');
        num.className = 'level-num';
        num.innerText = String(i).padStart(2, '0');
        
        const status = document.createElement('div');
        status.className = 'level-status';
        status.innerText = isUnlocked ? 'UNLOCKED' : 'LOCKED';

        box.appendChild(num);
        box.appendChild(status);

        if (isUnlocked) {
            box.onclick = function() { window.triggerDeployIntoMission(i); };
        }
        gridContainer.appendChild(box);
    }
};

window.triggerDeployIntoMission = function(selectedLevel) {
    document.getElementById('missionMenuOverlay').style.display = 'none';
    document.getElementById('hud-topbar').style.display = 'flex';
    document.getElementById('inGameControlsHUD').style.display = 'flex';
    document.getElementById('gameChatConsoleHUD').style.display = 'flex';
    
    window.isSessionStarted = true;
    window.isPaused = false;
    window.isDead = false;
    window.livesRemaining = 2; 
    document.getElementById('livesDisplay').innerText = "⭐⭐ RESPAWN READY";
    
    if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.init) {
        window.AudioEngine.init();
    }
    
    window.requestStageBacktrack(selectedLevel);

    if (window.gameLoopId) {
        cancelAnimationFrame(window.gameLoopId);
        window.gameLoopId = null;
    }
    window.gameLoopId = requestAnimationFrame(update);
};

window.triggerLocalRespawnCheckpoint = function() {
    document.getElementById('respawnMenuOverlay').style.display = 'none';
    document.getElementById('inGameControlsHUD').style.display = 'flex';
    document.getElementById('gameChatConsoleHUD').style.display = 'flex';
    window.isDead = false;
    window.isPaused = false;
    
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({ action: "select_stage", level: window.currentLevel }));
    }
    
    window.localPlayer.x = 50; 
    window.localPlayer.y = window.GROUND_Y - 150;
    window.localPlayer.vy = 0;
    window.lastDamageTime = performance.now() + 1500; 

    if (window.gameLoopId) {
        cancelAnimationFrame(window.gameLoopId);
        window.gameLoopId = null;
    }
    window.gameLoopId = requestAnimationFrame(update);
};

window.triggerExitToHubMenu = function() {
    window.isSessionStarted = false;
    window.isPaused = false;
    if (window.gameLoopId) {
        cancelAnimationFrame(window.gameLoopId);
        window.gameLoopId = null;
    }
    document.getElementById('pauseMenuOverlay').style.display = 'none';
    document.getElementById('respawnMenuOverlay').style.display = 'none';
    document.getElementById('hud-topbar').style.display = 'none';
    document.getElementById('inGameControlsHUD').style.display = 'none';
    document.getElementById('gameChatConsoleHUD').style.display = 'none';
    document.getElementById('mainMenuOverlay').style.display = 'flex';
    window.resetLevelState();
};

window.triggerExitToHubMenuFromGameOver = function() {
    window.isSessionStarted = false;
    window.isPaused = false;
    if (window.gameLoopId) {
        cancelAnimationFrame(window.gameLoopId);
        window.gameLoopId = null;
    }
    document.getElementById('gameOverMenuOverlay').style.display = 'none';
    document.getElementById('hud-topbar').style.display = 'none';
    document.getElementById('inGameControlsHUD').style.display = 'none';
    document.getElementById('gameChatConsoleHUD').style.display = 'none';
    document.getElementById('mainMenuOverlay').style.display = 'flex';
    window.resetLevelState();
};

window.togglePlayPauseState = function() {
    if (!window.isSessionStarted || window.isDead) return;
    window.isPaused = !window.isPaused;
    
    const overlay = document.getElementById('pauseMenuOverlay');
    const chatPanel = document.getElementById('gameChatConsoleHUD');
    const hudBtn = document.querySelector('#inGameControlsHUD .btn-hud-pause');
    
    if (window.isPaused) {
        if (overlay) overlay.style.display = 'flex';
        if (chatPanel) chatPanel.style.display = 'none';
        if (hudBtn) hudBtn.innerText = "▶️ RESUME MISSION";
        window.localPlayer.vx = 0;
        
        if (window.gameLoopId) {
            cancelAnimationFrame(window.gameLoopId);
            window.gameLoopId = null;
        }
    } else {
        if (overlay) overlay.style.display = 'none';
        if (chatPanel) chatPanel.style.display = 'flex';
        if (hudBtn) hudBtn.innerText = "⏸️ PAUSE MISSION";
        
        if (window.gameLoopId) {
            cancelAnimationFrame(window.gameLoopId);
        }
        window.gameLoopId = requestAnimationFrame(update);
    }
};

// ==========================================================================
// ⚔️ REAL-TIME PHYSICS SIMULATION TICK ENGINE LOOP
// ==========================================================================
function update() {
    if (!window.isSessionStarted || window.isPaused || window.isDead) {
        window.gameLoopId = null;
        return;
    }
    
    let platformsList = window.platforms;
    let now = performance.now();

    if ((window.keys['arrowdown'] || window.keys['s']) && window.localPlayer.isGrounded) {
        window.localPlayer.isProne = true; window.localPlayer.vx = 0;
    } else {
        window.localPlayer.isProne = false;
    }

    if (!window.localPlayer.isProne) {
        if (window.keys['arrowleft'] || window.keys['a']) { window.localPlayer.vx = -4.5; window.localPlayer.facing = -1; window.localPlayer.animFrame += 0.25; }
        else if (window.keys['arrowright'] || window.keys['d']) { window.localPlayer.vx = 4.5; window.localPlayer.facing = 1; window.localPlayer.animFrame += 0.25; }
        else { window.localPlayer.vx = 0; }
        window.localPlayer.x += window.localPlayer.vx;
    }

    if (window.localPlayer.x < 15) window.localPlayer.x = 15;
    if (window.localPlayer.x > window.WORLD_WIDTH - 15) window.localPlayer.x = window.WORLD_WIDTH - 15;

    if ((window.keys[' '] || window.keys['w']) && window.localPlayer.isGrounded) { window.localPlayer.vy = -12; window.localPlayer.isGrounded = false; }
    window.localPlayer.vy += window.GRAVITY; window.localPlayer.y += window.localPlayer.vy;

    if (!window.localPlayer.isGrounded) { window.localPlayer.flipRotation += window.localPlayer.facing * 0.15; }
    else { window.localPlayer.flipRotation = 0; }

    let currentGroundY = window.GROUND_Y;
    window.staticScenery.obstacles.forEach(o => {
        if (window.localPlayer.x + 10 > o.x && window.localPlayer.x - 10 < o.x + o.w) {
            if (window.localPlayer.y <= window.GROUND_Y && window.localPlayer.y >= window.GROUND_Y - o.h) { currentGroundY = window.GROUND_Y - o.h; }
        }
    });

    let grounded = false;
    if (window.localPlayer.y >= currentGroundY) { window.localPlayer.y = currentGroundY; window.localPlayer.vy = 0; grounded = true; }
    if (!grounded && window.localPlayer.vy >= 0) {
        platformsList.forEach(p => {
            if (window.localPlayer.x + 10 > p.x && window.localPlayer.x - 10 < p.x + p.w) {
                if (window.localPlayer.y >= p.y && window.localPlayer.y - window.localPlayer.vy <= p.y) { window.localPlayer.y = p.y; window.localPlayer.vy = 0; grounded = true; }
            }
        });
    }
    window.localPlayer.isGrounded = grounded;

    if (now - window.lastFireTime >= window.FIRE_RATE_INTERVAL) {
        window.lastFireTime = now;
        let startX = window.localPlayer.x + (window.localPlayer.facing * 25);
        let startY = window.localPlayer.isProne ? window.localPlayer.y - 12 : window.localPlayer.y - 50;
        if (window.localWeapon === "triple") {
            window.bullets.push({ x: startX, y: startY, vx: window.localPlayer.facing * 12, vy: -2.5 });
            window.bullets.push({ x: startX, y: startY, vx: window.localPlayer.facing * 12, vy: 0 });
            window.bullets.push({ x: startX, y: startY, vx: window.localPlayer.facing * 12, vy: 2.5 });
        } else {
            window.bullets.push({ x: startX, y: startY, vx: window.localPlayer.facing * 12, vy: 0 });
        }
        if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.playLaser) window.AudioEngine.playLaser();
    }

    for (let id in window.aliens) {
        let alien = window.aliens[id];
        if (!window.alienLastFire[id]) window.alienLastFire[id] = now - window.randOffset(1500);
        
        let speedIntervalMultiplier = 1.0;
        if (window.selectedDifficulty === "easy") speedIntervalMultiplier = 1.6;
        if (window.selectedDifficulty === "extreme") speedIntervalMultiplier = 0.5;

        if (now - window.alienLastFire[id] >= (window.ENEMY_FIRE_INTERVAL * speedIntervalMultiplier)) {
            window.alienLastFire[id] = now;
            let dirX = window.localPlayer.x > alien.x ? 1 : -1;
            window.enemyProjectiles.push({ x: alien.x, y: alien.y - 30, vx: dirX * 4.5, vy: 0, type: "alien" });
        }
    }

    if (window.boss && !window.boss.isDead && Math.abs(window.boss.x - window.localPlayer.x) < 1400) {
        if (now - window.bossLastFireTime >= (2200 - (window.currentLevel * 30))) {
            window.bossLastFireTime = now;
            let angleRad = Math.atan2((window.localPlayer.y - 40) - window.boss.y, window.localPlayer.x - window.boss.x);
            window.enemyProjectiles.push({ x: window.boss.x - 40, y: window.boss.y, vx: Math.cos(angleRad) * 6.5, vy: Math.sin(angleRad) * 6.5, type: "boss" });
        }
    }

    window.enemyProjectiles.forEach((p, pIdx) => {
        p.x += p.vx; p.y += p.vy; 
        if (Math.abs(p.x - window.localPlayer.x) > 1700) { window.enemyProjectiles.splice(pIdx, 1); return; }
        let playerHitRadiusY = window.localPlayer.isProne ? 20 : 60;
        let playerCenterY = window.localPlayer.isProne ? window.localPlayer.y - 10 : window.localPlayer.y - 40;
        if (Math.abs(p.x - window.localPlayer.x) < 40 && Math.abs(p.y - playerCenterY) < playerHitRadiusY) { window.enemyProjectiles.splice(pIdx, 1); window.triggerPlayerDamage(now); }
    });

    for (let bIdx = window.bullets.length - 1; bIdx >= 0; bIdx--) {
        let b = window.bullets[bIdx]; b.x += b.vx; b.y += b.vy;
        if (b.x < window.cameraX || b.x > window.cameraX + window.canvas.width || b.y < 0 || b.y > window.canvas.height) { window.bullets.splice(bIdx, 1); continue; }
        let bulletHit = false;
        for (let aID in window.aliens) {
            let alien = window.aliens[aID];
            if (b.x > alien.x - 30 && b.x < alien.x + 30 && b.y > alien.y - 65 && b.y < alien.y) {
                window.bullets.splice(bIdx, 1); 
                window.socket.send(JSON.stringify({ action: "kill_alien", alienId: aID })); 
                window.gameScore += 50; document.getElementById('scoreDisplay').innerText = String(window.gameScore).padStart(4, '0');
                bulletHit = true; break;
            }
        }
        if (bulletHit) continue;
        for (let pID in window.pods) {
            let pod = window.pods[pID];
            if (!pod.isDead && b.x > pod.x - 50 && b.x < pod.x + 50 && b.y > pod.y - 90 && b.y < pod.y) {
                window.bullets.splice(bIdx, 1); 
                window.socket.send(JSON.stringify({ action: "hit_pod", podId: pID })); 
                window.gameScore += 20; document.getElementById('scoreDisplay').innerText = String(window.gameScore).padStart(4, '0');
                bulletHit = true; break;
            }
        }
        if (bulletHit) continue;
        if (window.boss && !window.boss.isDead) {
            if (b.x > window.boss.x - 100 && b.x < window.boss.x + 100 && b.y > window.boss.y - 120 && b.y < window.boss.y + 60) { 
                window.bullets.splice(bIdx, 1); 
                window.socket.send(JSON.stringify({ action: "hit_boss" })); 
            }
        }
    }

    for (let id in window.crates) {
        let crate = window.crates[id];
        if (!crate.isDead && Math.abs(window.localPlayer.x - crate.x) < 40 && Math.abs((window.localPlayer.y - 35) - crate.y) < 40) { 
            window.socket.send(JSON.stringify({ action: "collect_crate", crateId: id })); 
        }
    }

    for (let id in window.pods) {
        let pod = window.pods[id];
        if (!pod.isDead) {
            let insidePodX = window.localPlayer.x > pod.x - 50 && window.localPlayer.x < pod.x + 50;
            let insidePodY = window.localPlayer.y > pod.y - 80 && window.localPlayer.y < pod.y;
            if (insidePodX && insidePodY) {
                window.triggerFixedPodDamage(now);
            }
        }
    }

    if (window.boss) {
        document.getElementById('bossNameLabel').innerText = window.boss.type.toUpperCase();
        document.getElementById('bossBar').style.width = ((window.boss.health / window.boss.maxHealth) * 100) + '%';
        if (!window.boss.isDead) {
            document.getElementById('bossHealthPanel').style.display = 'block';
        } else {
            document.getElementById('bossHealthPanel').style.display = 'none';
            if (window.localPlayer.x >= window.WORLD_WIDTH - 65 && window.socket.readyState === WebSocket.OPEN) { window.socket.send(JSON.stringify({ action: "next_level" })); }
        }
    }

    window.cameraX = window.localPlayer.x - window.canvas.width / 2;
    if (window.cameraX < 0) window.cameraX = 0;
    if (window.cameraX > window.WORLD_WIDTH - window.canvas.width) window.cameraX = window.WORLD_WIDTH - window.canvas.width;

    if (window.socket && window.socket.readyState === WebSocket.OPEN) { 
        window.socket.send(JSON.stringify({ x: window.localPlayer.x, y: window.localPlayer.y, facing: window.localPlayer.facing, isFiring: true })); 
    }
    window.renderGameFrame();

    if (!window.isPaused && !window.isDead && window.isSessionStarted) {
        window.gameLoopId = requestAnimationFrame(update);
    } else {
        window.gameLoopId = null;
    }
}

// ==========================================================================
// 🎨 PROCEDURAL SCENERY & LAYER BACKGROUND RENDERING MATRIX
// ==========================================================================
window.renderGameFrame = function() {
    let theme = window.getActiveTheme(window.currentLevel);
    window.ctx.fillStyle = theme.bg; window.ctx.fillRect(0, 0, window.canvas.width, window.canvas.height);

    window.ctx.save();
    let scrollSpeedFactor = window.cameraX * 0.4;
    window.ctx.strokeStyle = `hsla(${(window.currentLevel * 60) % 360}, 60%, 40%, 0.15)`;
    window.ctx.lineWidth = 2;
    
    let gridSpacing = 40 + (window.currentLevel * 4);
    for (let xOffset = -scrollSpeedFactor % gridSpacing; xOffset < window.canvas.width; xOffset += gridSpacing) {
        window.ctx.beginPath(); window.ctx.moveTo(xOffset, 0); window.ctx.lineTo(xOffset, window.GROUND_Y); window.ctx.stroke();
    }
    for (let yOffset = 0; yOffset < window.GROUND_Y; yOffset += gridSpacing) {
        window.ctx.beginPath(); window.ctx.moveTo(0, yOffset); window.ctx.lineTo(window.canvas.width, yOffset); window.ctx.stroke();
    }
    window.ctx.restore();

    window.ctx.save(); window.ctx.translate(-window.cameraX * 0.25, 0); window.ctx.fillStyle = theme.forest;
    window.staticScenery.trees.forEach(t => {
        window.ctx.beginPath(); window.ctx.moveTo(t.x, window.GROUND_Y); window.ctx.lineTo(t.x + t.width/2, window.GROUND_Y - t.height); window.ctx.lineTo(t.x + t.width, window.GROUND_Y); window.ctx.closePath(); window.ctx.fill();
    });
    window.ctx.restore();

    window.ctx.save(); window.ctx.translate(-window.cameraX, 0);
    window.ctx.fillStyle = theme.grass || "#166534";
    window.staticScenery.grass.forEach(g => { window.ctx.fillRect(g.x, window.GROUND_Y - g.size, 5, g.size); window.ctx.fillRect(g.x - 4, window.GROUND_Y - g.size + 6, 12, 3); });

    window.staticScenery.obstacles.forEach(o => {
        if (o.type === "box") {
            window.ctx.fillStyle = "#334155"; window.ctx.fillRect(o.x, window.GROUND_Y - o.h, o.w, o.h);
            window.ctx.strokeStyle = "#475569"; window.ctx.lineWidth = 4; window.ctx.strokeRect(o.x, window.GROUND_Y - o.h, o.w, o.h);
            window.ctx.beginPath(); window.ctx.moveTo(o.x, window.GROUND_Y - o.h); window.ctx.lineTo(o.x + o.w, window.GROUND_Y); window.ctx.stroke();
        } else {
            window.ctx.fillStyle = "#991b1b"; window.ctx.fillRect(o.x, window.GROUND_Y - o.h, o.w, o.h);
            window.ctx.fillStyle = "#ff7700"; if (Math.floor(performance.now() / 100) % 2 === 0) window.ctx.fillRect(o.x + 6, window.GROUND_Y - o.h - 12, o.w - 12, 12);
        }
    });

    window.platforms.forEach(p => {
        window.ctx.fillStyle = "#161a22"; window.ctx.fillRect(p.x, p.y, p.w, p.height);
        window.ctx.fillStyle = theme.plat; window.ctx.fillRect(p.x, p.y, p.w, 6);
        window.ctx.strokeStyle = "#334155"; window.ctx.lineWidth = 2;
        for (let i = p.x + 15; i < p.x + p.w - 15; i += 30) { window.ctx.beginPath(); window.ctx.moveTo(i, p.y + 6); window.ctx.lineTo(i - 8, p.y + p.height); window.ctx.stroke(); }
    });

    window.ctx.fillStyle = "#090b11"; window.ctx.fillRect(0, window.GROUND_Y, window.WORLD_WIDTH, window.canvas.height - window.GROUND_Y);
    window.ctx.fillStyle = theme.plat; window.ctx.fillRect(0, window.GROUND_Y, window.WORLD_WIDTH, 6);

    for (let id in window.pods) {
        let pod = window.pods[id];
        if (pod.isDead) { window.ctx.fillStyle = '#141414'; window.ctx.beginPath(); window.ctx.arc(pod.x, pod.y, 45, 0, Math.PI, true); window.ctx.fill(); continue; }
        let pulse = 40 + Math.sin(Date.now() * 0.008) * 6;
        window.ctx.fillStyle = '#4a030d'; window.ctx.beginPath(); window.ctx.ellipse(pod.x, pod.y - 20, 50, pulse, 0, 0, 2 * Math.PI); window.ctx.fill();
        window.ctx.fillStyle = '#990011'; window.ctx.beginPath(); window.ctx.ellipse(pod.x, pod.y - 20, 25, pulse - 10, 0, 0, 2 * Math.PI); window.ctx.fill();
        window.ctx.fillStyle = '#222'; window.ctx.fillRect(pod.x - 40, pod.y - 80, 80, 10);
        window.ctx.fillStyle = '#00ffcc'; window.ctx.fillRect(pod.x - 40, pod.y - 80, (pod.health / 100) * 80, 10);
    }

    for (let id in window.crates) {
        let crate = window.crates[id];
        if (!crate.isDead) {
            window.ctx.fillStyle = '#1e293b'; window.ctx.fillRect(crate.x - 20, crate.y - 20, 40, 40);
            window.ctx.strokeStyle = '#00ffcc'; window.ctx.lineWidth = 3; window.ctx.strokeRect(crate.x - 20, crate.y - 20, 40, 40);
            window.ctx.fillStyle = '#00ffcc'; window.ctx.font = 'bold 20px monospace'; window.ctx.fillText("W", crate.x - 8, crate.y + 6);
            window.ctx.strokeStyle = '#475569'; window.ctx.lineWidth = 2;
            window.ctx.beginPath(); window.ctx.moveTo(crate.x - 20, crate.y - 20); window.ctx.lineTo(crate.x, crate.y - 45); window.ctx.lineTo(crate.x + 20, crate.y - 20); window.ctx.stroke();
        }
    }

    if (window.boss) {
        if (!window.boss.isDead) {
            window.ctx.save(); window.ctx.translate(window.boss.x, window.boss.y);
            let hueRotationAngle = (window.currentLevel * 45) % 360;
            window.ctx.strokeStyle = `hsl(${hueRotationAngle}, 85%, 25%)`; window.ctx.lineWidth = 5;
            let wingFlap = Math.sin(Date.now() * 0.006) * 35;
            for (let i = 0; i < 3; i++) {
                window.ctx.beginPath(); window.ctx.moveTo(-60, -15 + i*15); window.ctx.lineTo(-200 - (window.currentLevel*3), -90 - wingFlap + i*20); window.ctx.lineTo(-120, 30 + i*15); window.ctx.closePath(); window.ctx.fillStyle = `hsl(${hueRotationAngle}, 80%, 15%)`; window.ctx.fill(); window.ctx.stroke();
                window.ctx.beginPath(); window.ctx.moveTo(60, -15 + i*15); window.ctx.lineTo(200 + (window.currentLevel*3), -90 - wingFlap + i*20); window.ctx.lineTo(120, 30 + i*15); window.ctx.closePath(); window.ctx.fill(); window.ctx.stroke();
            }
            window.ctx.fillStyle = `hsl(${(hueRotationAngle + 180) % 360}, 75%, 20%)`;
            window.ctx.beginPath(); window.ctx.ellipse(0, 0, 95, 115, 0, 0, 2 * Math.PI); window.ctx.fill();
            window.ctx.fillStyle = '#ff0033'; window.ctx.beginPath(); window.ctx.arc(0, -15, 24 + Math.sin(Date.now() * 0.012) * 5, 0, 2 * Math.PI); window.ctx.fill();
            window.ctx.fillStyle = '#fff'; window.ctx.font = 'bold 12px sans-serif'; window.ctx.fillText("CORE LEVEL " + window.currentLevel, -40, 40);
            window.ctx.restore();
        } else if (window.bossDeathAnimationTimer > 0) {
            for (let i = 0; i < 25; i++) {
                let pX = window.boss.x + (Math.random() - 0.5) * 250; let pY = window.boss.y + (Math.random() - 0.5) * 280; let size = 15 + Math.random() * 45;
                let grad = window.ctx.createRadialGradient(pX, pY, 4, pX, pY, size); grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.3, '#ffcc00'); grad.addColorStop(1, 'transparent');
                window.ctx.fillStyle = grad; window.ctx.beginPath(); window.ctx.arc(pX, pY, size, 0, 2 * Math.PI); window.ctx.fill();
            }
            window.bossDeathAnimationTimer--;
        }
    }

    if (!window.isDead) { 
        if (performance.now() - window.lastDamageTime < 350 && Math.floor(performance.now() / 50) % 2 === 0) { window.ctx.globalAlpha = 0.3; }
        window.ctx.save(); window.ctx.translate(window.localPlayer.x, window.localPlayer.y); window.ctx.scale(2.0, 2.0); 
        
        let customSkinColor = window.playerSkinColor || '#3b82f6';
        let customNameLabel = (window.accountProfile && window.accountProfile.username) ? window.accountProfile.username : "YOU";
        
        if (window.localPlayer.flipRotation !== 0) { 
            window.ctx.rotate(window.localPlayer.flipRotation); 
            window.drawRealisticCommando(0, 0, customSkinColor, window.localPlayer.facing, customNameLabel, window.localPlayer.animFrame); 
        }
        else if (window.localPlayer.isProne) {
            window.ctx.scale(window.localPlayer.facing, 1); window.ctx.fillStyle = '#2f3e1b'; window.ctx.fillRect(-18, -10, 36, 9); 
            window.ctx.fillStyle = customSkinColor; window.ctx.fillRect(-18, -10, 6, 9);  
            window.ctx.beginPath(); window.ctx.arc(14, -8, 6, 0, 2*Math.PI); window.ctx.fill(); window.ctx.fillStyle = '#00ffcc'; window.ctx.fillRect(14, -10, 4, 2); window.ctx.fillStyle = '#0f172a'; window.ctx.fillRect(6, -7, 18, 4); 
        } else { 
            window.drawRealisticCommando(0, 0, customSkinColor, window.localPlayer.facing, customNameLabel, window.localPlayer.animFrame); 
        }
        window.ctx.restore(); window.ctx.globalAlpha = 1.0;
    } else { window.ctx.fillStyle = "#ff0033"; window.ctx.font = "bold 24px sans-serif"; window.ctx.fillText("💀 Wasted", window.localPlayer.x - 60, window.localPlayer.y - 40); }

    for (let id in window.remotePlayers) {
        window.ctx.save(); window.ctx.translate(window.remotePlayers[id].x, window.remotePlayers[id].y); window.ctx.scale(2.0, 2.0);
        let peerSkin = window.remotePlayers[id].profile ? window.remotePlayers[id].profile.avatarStyle : '#e11d48';
        let peerName = window.remotePlayers[id].profile ? window.remotePlayers[id].profile.username : 'TEAMMATE';
        window.drawRealisticCommando(0, 0, peerSkin, window.remotePlayers[id].facing, peerName, 0);
        window.ctx.restore();
    }
    
    for (let id in window.aliens) { window.ctx.save(); window.ctx.translate(window.aliens[id].x, window.aliens[id].y); window.ctx.scale(2.0, 2.0); window.drawRealisticAlien(0, 0, theme.plat); window.ctx.restore(); }

    window.ctx.fillStyle = '#00ffcc'; window.bullets.forEach(b => window.ctx.fillRect(b.x, b.y, 24, 5)); 
    window.enemyProjectiles.forEach(p => { window.ctx.fillStyle = p.type === "boss" ? "#ff2a00" : "#bc13fe"; window.ctx.beginPath(); window.ctx.arc(p.x, p.y, p.type === "boss" ? 14 : 8, 0, 2 * Math.PI); window.ctx.fill(); });
    window.ctx.restore(); 
};

// ==========================================================================
// 🎨 PROCEDURAL SKELETAL RENDERING METHODS
// ==========================================================================
window.drawRealisticCommando = function(x, y, trimColor, facing, name, frame) {
    window.ctx.save(); window.ctx.translate(x, y); window.ctx.scale(facing, 1);
    let cycle = Math.sin(frame) * 12;
    window.ctx.fillStyle = '#2f3e1b'; window.ctx.strokeStyle = '#1d2a10'; window.ctx.lineWidth = 2;
    window.ctx.beginPath(); window.ctx.ellipse(-4, -7, 5, 8, 0.2 + (cycle*0.01), 0, 2*Math.PI); window.ctx.fill(); window.ctx.stroke();
    window.ctx.fillStyle = '#12140f'; window.ctx.fillRect(-8, 0, 7, 4);
    window.ctx.fillStyle = '#2f3e1b'; window.ctx.beginPath(); window.ctx.ellipse(4, -7, 5, 8, -0.2 - (cycle*0.01), 0, 2*Math.PI); window.ctx.fill(); window.ctx.stroke();
    window.ctx.fillStyle = '#12140f'; window.ctx.fillRect(2, 0, 7, 4);
    window.ctx.fillStyle = '#3f5228'; window.ctx.fillRect(-8, -26, 16, 19);
    window.ctx.fillStyle = trimColor; window.ctx.fillRect(-8, -24, 3, 15);
    window.ctx.fillStyle = '#1e2912'; window.ctx.fillRect(-5, -23, 10, 5);
    window.ctx.fillStyle = '#d9a07e'; window.ctx.beginPath(); window.ctx.arc(-8, -23, 4, 0, 2*Math.PI); window.ctx.fill(); window.ctx.fillRect(-11, -21, 4, 10);
    window.ctx.fillStyle = '#1e2530'; window.ctx.fillRect(-2, -19, 28, 5);
    window.ctx.fillStyle = '#0f131a'; window.ctx.fillRect(4, -14, 4, 6);
    window.ctx.fillStyle = '#ffcc00'; if (window.keys[' '] || Math.random() > 0.8) window.ctx.fillRect(26, -20, 6, 7);
    window.ctx.fillStyle = '#d9a07e'; window.ctx.beginPath(); window.ctx.arc(0, -32, 6, 0, 2*Math.PI); window.ctx.fill();
    window.ctx.fillStyle = '#475569'; window.ctx.beginPath(); window.ctx.arc(0, -34, 7.5, Math.PI, 2*Math.PI); window.ctx.fill();
    window.ctx.fillStyle = '#00ffcc'; window.ctx.fillRect(2, -33, 4, 2);
    window.ctx.scale(facing, 1); window.ctx.fillStyle = '#94a3b8'; window.ctx.font = 'bold 8px monospace'; window.ctx.fillText(name, -16, -44);
    window.ctx.restore();
};

window.drawRealisticAlien = function(x, y, bladeColor) {
    window.ctx.save(); window.ctx.translate(x, y); window.ctx.strokeStyle = '#2d0c3a'; window.ctx.lineWidth = 3; let cycle = Math.sin(Date.now() * 0.025 + x) * 6;
    window.ctx.beginPath(); window.ctx.moveTo(-8, -12); window.ctx.lineTo(-16, -6 + cycle); window.ctx.lineTo(-18, 0 + cycle); window.ctx.moveTo(8, -12); window.ctx.lineTo(16, -6 - cycle); window.ctx.lineTo(18, 0 - cycle); window.ctx.stroke();
    window.ctx.fillStyle = '#1c0324'; window.ctx.beginPath(); window.ctx.arc(0, -18, 14, 0, 2 * Math.PI); window.ctx.fill();
    window.ctx.fillStyle = '#0d0112'; window.ctx.beginPath(); window.ctx.ellipse(window.facingDir(x), -26, 18, 8, 0.15, 0, 2 * Math.PI); window.ctx.fill();
    window.ctx.fillStyle = bladeColor; window.ctx.fillRect(-4, -26, 3, 3); window.ctx.fillRect(4, -26, 3, 3); window.ctx.restore();
};

window.facingDir = function(alienX) {
    if (window.remotePlayers && Object.keys(window.remotePlayers).length > 0) { 
        let first = Object.values(window.remotePlayers)[0]; 
        return alienX < first.x ? 1 : -1; 
    }
    return window.localPlayer.x > alienX ? 1 : -1;
};

window.randOffset = function(max) { return Math.floor(Math.random() * max); };

window.addEventListener('load', () => {
    window.isSessionStarted = false;
    window.isPaused = false;
    window.renderGameFrame();
});
