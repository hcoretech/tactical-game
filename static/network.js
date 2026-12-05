// static/network.js

window.myID = "commando_" + Math.floor(Math.random() * 89999 + 10000);
window.socket = new WebSocket('ws://' + window.location.host + '/ws/contra?id=' + window.myID);

window.remotePlayers = {};
window.aliens = {};
window.pods = {};
window.crates = {};
window.boss = null;
window.bullets = [];
window.enemyProjectiles = []; 
window.alienLastFire = {}; 

window.localPlayer = { 
    x: 50, 
    y: GROUND_Y, 
    vy: 0, 
    vx: 0, 
    facing: 1, 
    isFiring: false, 
    isGrounded: true, 
    animFrame: 0, 
    isProne: false, 
    flipRotation: 0 
};

// 🆔 Global Account Profile State Tracker Object
window.accountProfile = {
    username: "Player_One",
    avatarStyle: "#3b82f6", // Default Cobalt Blue
    walletAddress: "",
    isPremium: false
};

window.socket.onmessage = function(event) {
    const data = JSON.parse(event.data);
    
    if (data.chatUser && data.chatText) {
        const log = document.getElementById('chatMessageLog');
        if (log) {
            const msg = document.createElement('div');
            const isMe = data.chatUser === window.myID;
            msg.innerHTML = `<span style="color:${isMe ? '#00ffcc' : '#ff0055'}">[${data.chatUser}]</span>: ${data.chatText}`;
            log.appendChild(msg);
            log.scrollTop = log.scrollHeight;
        }
        return; 
    }

    if (data.feedbackAcknowledge) {
        alert(`📥 ARSENAL CENTRAL LOG LOGGED:\n"${data.feedbackText}"\nYour game feature request has been successfully written directly to the server log file!`);
        return;
    }

    if (!window.isSessionStarted || window.isPaused) return; 
    
    window.aliens = data.aliens || {};
    window.pods = data.pods || {};
    window.crates = data.crates || {};
    window.stageCleared = data.stageCleared;
    
    if (data.boss) {
        if (window.boss && !window.boss.isDead && data.boss.isDead) { 
            window.bossDeathAnimationTimer = 120; 
            if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.playExplosion) {
                window.AudioEngine.playExplosion(); 
            }
        }
        window.boss = data.boss;
    }
    
    if (data.maxLevelUnlocked && data.maxLevelUnlocked !== window.maxLevelUnlocked) {
        window.maxLevelUnlocked = data.maxLevelUnlocked;
    }
    
    if (data.currentLevel !== window.currentLevel) {
        window.currentLevel = data.currentLevel;
        const lvlView = document.getElementById('levelDisplay');
        if (lvlView) lvlView.innerText = 'STAGE ' + window.currentLevel + ' / 30';
        window.resetLevelState();
    }

    if (data.players && data.players[window.myID]) {
        let serverHealthValue = data.players[window.myID].health;
        window.localHealth = serverHealthValue * 10;
        window.localWeapon = data.players[window.myID].weaponType || "normal";
        
        if (serverHealthValue <= 0 || window.localHealth <= 0) {
            window.localHealth = 0;
        }
        
        const hpText = document.getElementById('healthDisplay');
        const hpBar = document.getElementById('healthBar');
        if (hpText) hpText.innerText = window.localHealth + ' HP';
        if (hpBar) hpBar.style.width = ((window.localHealth / 1000) * 100) + '%';
        
        if (window.localHealth === 0 && !window.isDead) {
            window.executeLocalPlayerDeathRoutine();
        }
        
        const wpnB = document.getElementById('wpnBadge');
        if (wpnB) {
            if (window.localWeapon === "spread") {
                wpnB.innerText = "🔥 S-SPREAD LASER TIER";
                wpnB.style.color = "#ff3300";
            } else if (window.localWeapon === "triple") {
                wpnB.innerText = "🚀 TRIPLE BARRAGE";
                wpnB.style.color = "#ffaa00";
            } else {
                wpnB.innerText = "NORMAL RIFLE";
                wpnB.style.color = "#00ffcc";
            }
        }
    }
    
    let pList = data.players || {}; 
    delete pList[window.myID]; 
    window.remotePlayers = pList; 
};

window.executeLocalPlayerDeathRoutine = function() {
    window.isDead = true;
    window.livesRemaining--;
    window.localHealth = 0;
    
    if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.playExplosion) {
        window.AudioEngine.playExplosion();
    }

    window.keys = {};

    const livesView = document.getElementById('livesDisplay');
    const respawnOver = document.getElementById('respawnMenuOverlay');
    const gameOverOver = document.getElementById('gameOverMenuOverlay');
    const mainOver = document.getElementById('mainMenuOverlay');
    const pauseOver = document.getElementById('pauseMenuOverlay');
    const chatHUD = document.getElementById('gameChatConsoleHUD');
    const controlsHUD = document.getElementById('inGameControlsHUD');

    if (window.livesRemaining > 0) {
        if (livesView) livesView.innerText = "⭐ LAST LIFE STANDING";
        if (respawnOver) respawnOver.style.display = 'flex';
        if (mainOver) mainOver.style.display = 'none';
        if (pauseOver) pauseOver.style.display = 'none';
        if (gameOverOver) gameOverOver.style.display = 'none';
        if (chatHUD) chatHUD.style.display = 'none';
        if (controlsHUD) controlsHUD.style.display = 'none';
    } else {
        if (livesView) livesView.innerText = "💀 ELIMINATED";
        if (gameOverOver) gameOverOver.style.display = 'flex';
        if (mainOver) mainOver.style.display = 'none';
        if (respawnOver) respawnOver.style.display = 'none';
        if (pauseOver) pauseOver.style.display = 'none';
        if (chatHUD) chatHUD.style.display = 'none';
        if (controlsHUD) controlsHUD.style.display = 'none';
    }
};

window.rebuildStageDropdownUI = function() {};

window.requestStageBacktrack = function(targetLevelValue) {
    if (window.socket && window.socket.readyState === 1) { 
        window.socket.send(JSON.stringify({ action: "select_stage", level: parseInt(targetLevelValue) }));
    }
};

window.resetLevelState = function() {
    window.localPlayer.x = 50; 
    window.localPlayer.y = window.GROUND_Y; 
    window.localPlayer.vy = 0; 
    window.localPlayer.vx = 0;
    window.bullets = []; 
    window.enemyProjectiles = []; 
    window.alienLastFire = {}; 
    window.bossLastFireTime = 0;
};

window.triggerPlayerDamage = function(timestampClock) {
    if (timestampClock - window.lastDamageTime >= 500 && window.socket && window.socket.readyState === 1 && !window.isDead) { 
        window.lastDamageTime = timestampClock; 
        window.socket.send(JSON.stringify({ 
            action: "take_damage", 
            difficulty: window.selectedDifficulty || "hard" 
        })); 
        
        if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.playDamageImpact) {
            window.AudioEngine.playDamageImpact();
        }
    }
};

window.triggerFixedPodDamage = function(timestampClock) {
    if (timestampClock - window.lastDamageTime >= 500 && window.socket && window.socket.readyState === 1 && !window.isDead) {
        window.lastDamageTime = timestampClock;
        window.socket.send(JSON.stringify({ 
            action: "take_fixed_pod_damage" 
        }));
        if (typeof window.AudioEngine !== 'undefined' && window.AudioEngine.playDamageImpact) {
            window.AudioEngine.playDamageImpact();
        }
    }
};

// 🦊 METAMASK NON-CUSTODIAL WEB3 WALLET ACCOUNT LINKER
window.linkCryptoWallet = async function() {
    if (typeof window.ethereum !== 'undefined') {
        try {
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            if (accounts.length > 0) {
                window.accountProfile.walletAddress = accounts[0];
                window.accountProfile.isPremium = true;
                
                // Dispatch verified token addresses downstream to secure backend routes
                if (window.socket && window.socket.readyState === 1) {
                    window.socket.send(JSON.stringify({
                        action: "verify_wallet_tier",
                        walletAddress: accounts[0]
                    }));
                }
                
                // Alter look components to acknowledge authorization status
                const walletBtn = document.getElementById('walletConnectBtn');
                if (walletBtn) {
                    walletBtn.innerText = "👑 PREMIUM ACCESS ACTIVATED";
                    walletBtn.style.background = "#22c55e";
                    walletBtn.disabled = true;
                }
                alert("🔗 SECURE ACCOUNT ATTACHED!\nPremium weapon configurations and color customizations have been unlocked.");
            }
        } catch (err) {
            alert("Wallet access authorization rejected.");
        }
    } else {
        alert("Web3 Browser Wallet extension not detected! Please install MetaMask to enable this feature.");
    }
};

// Fire dynamic profile selection changes instantly across active sync loops
window.dispatchActiveProfileSync = function() {
    const nameVal = document.getElementById('playerNameInput').value.trim();
    const skinVal = document.getElementById('playerSkinSelect').value;
    
    if (nameVal !== "") window.accountProfile.username = nameVal;
    window.accountProfile.avatarStyle = skinVal;
    
    if (window.socket && window.socket.readyState === 1) {
        window.socket.send(JSON.stringify({
            action: "sync_profile",
            username: window.accountProfile.username,
            avatarStyle: window.accountProfile.avatarStyle
        }));
    }
};
