// --- IN-BUILT AUDIO SYSTEM ---
class SoundEngine {
    constructor() { this.ctx = null; this.bgm = null; }
    init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    playTone(f, t, d, v = 0.1) {
        if (!this.ctx) return;
        try {
            let o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = t; o.frequency.setValueAtTime(f, this.ctx.currentTime);
            g.gain.setValueAtTime(v, this.ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + d);
            o.connect(g); g.connect(this.ctx.destination);
            o.start(); o.stop(this.ctx.currentTime + d);
        } catch (e) {}
    }
    clickSFX() { this.playTone(600, 'sine', 0.08, 0.15); }
    jumpSFX() { this.playTone(400, 'sine', 0.15, 0.2); }
    slideSFX() { this.playTone(200, 'triangle', 0.15, 0.2); }
    coinSFX() { this.playTone(987, 'sine', 0.08, 0.15); setTimeout(() => this.playTone(1318, 'sine', 0.1, 0.15), 50); }
    crashSFX() { this.playTone(110, 'sawtooth', 0.3, 0.3); }
    startBGM() {
        this.init(); if (this.bgm) clearInterval(this.bgm);
        let notes = [261, 329, 392, 523, 440], s = 0;
        this.bgm = setInterval(() => { this.playTone(notes[s % notes.length], 'sine', 0.15, 0.03); s++; }, 230);
    }
    stopBGM() { if (this.bgm) clearInterval(this.bgm); }
}

const audio = new SoundEngine();

// --- THREE.JS SCENE SETUP ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
scene.fog = new THREE.FogExp2(0x0f172a, 0.018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(20, 40, -20);
dirLight.castShadow = true;
scene.add(dirLight);

// --- 3D CHARACTER RIG ---
function createCharacter() {
    const group = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0284c7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.45), jacketMat);
    torso.position.y = 0.95; torso.castShadow = true;
    group.add(torso);

    // Head & Cap
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), skinMat);
    head.position.set(0, 1.6, 0); head.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.36), new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
    cap.position.set(0, 1.8, 0.02);
    group.add(head, cap);

    // Limbs
    const armGeo = new THREE.BoxGeometry(0.18, 0.65, 0.18);
    const armL = new THREE.Group(); armL.position.set(-0.46, 1.3, 0);
    const mArmL = new THREE.Mesh(armGeo, jacketMat); mArmL.position.y = -0.25; armL.add(mArmL);
    
    const armR = new THREE.Group(); armR.position.set(0.46, 1.3, 0);
    const mArmR = new THREE.Mesh(armGeo, jacketMat); mArmR.position.y = -0.25; armR.add(mArmR);

    const legGeo = new THREE.BoxGeometry(0.22, 0.7, 0.22);
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
    const legL = new THREE.Group(); legL.position.set(-0.2, 0.65, 0);
    const mLegL = new THREE.Mesh(legGeo, pantsMat); mLegL.position.y = -0.3; legL.add(mLegL);

    const legR = new THREE.Group(); legR.position.set(0.2, 0.65, 0);
    const mLegR = new THREE.Mesh(legGeo, pantsMat); mLegR.position.y = -0.3; legR.add(mLegR);

    group.add(armL, armR, legL, legR);
    return { root: group, torso, armL, armR, legL, legR };
}

const player = createCharacter();
scene.add(player.root);

// --- ENVIRONMENT & TRACK ---
const LANES = [-3, 0, 3];
const trackGround = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 300),
    new THREE.MeshStandardMaterial({ color: 0x1e293b })
);
trackGround.rotation.x = -Math.PI / 2;
trackGround.position.z = 100;
scene.add(trackGround);

let obstacles = [], coins = [];

function spawnObstacle(zPos, laneIdx) {
    const type = Math.random();
    let mesh;
    if (type < 0.5) {
        // Hurdle
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.2), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
        mesh.position.set(LANES[laneIdx], 0.3, zPos);
        mesh.userData = { type: 'hurdle', bounds: { h: 0.6 } };
    } else {
        // Train
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.2, 12), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
        mesh.position.set(LANES[laneIdx], 1.6, zPos);
        mesh.userData = { type: 'train', bounds: { h: 3.2 } };
    }
    mesh.castShadow = true;
    scene.add(mesh);
    obstacles.push(mesh);
}

function spawnCoins(zPos, laneIdx) {
    for (let i = 0; i < 3; i++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
        coin.rotation.x = Math.PI / 2;
        coin.position.set(LANES[laneIdx], 0.8, zPos + i * 2);
        scene.add(coin);
        coins.push(coin);
    }
}

// --- GAMEPLAY CONTROLS & STATE ---
let gameState = 'LOBBY', speed = 0.5, score = 0, coinCount = 0;
let lane = 1, targetX = 0, playerY = 0, velY = 0, isJumping = false, isSliding = false, slideTimer = 0;

function startGame() {
    audio.init(); audio.clickSFX(); audio.startBGM();
    gameState = 'RUNNING'; speed = 0.5; score = 0; coinCount = 0; lane = 1; targetX = LANES[1];
    playerY = 0; isJumping = false; isSliding = false;

    obstacles.forEach(o => scene.remove(o));
    coins.forEach(c => scene.remove(c));
    obstacles = []; coins = [];

    for (let z = 30; z < 200; z += 35) {
        let l = Math.floor(Math.random() * 3);
        spawnObstacle(z, l);
        spawnCoins(z - 5, (l + 1) % 3);
    }

    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('lobbyScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
}

function gameOver() {
    gameState = 'GAMEOVER'; audio.stopBGM(); audio.crashSFX();
    document.getElementById('finalScore').innerText = Math.floor(score);
    document.getElementById('finalCoins').innerText = coinCount;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

window.addEventListener('keydown', (e) => {
    if (gameState !== 'RUNNING') return;
    if ((e.key === 'ArrowLeft' || e.key === 'a') && lane > 0) { lane--; targetX = LANES[lane]; audio.clickSFX(); }
    if ((e.key === 'ArrowRight' || e.key === 'd') && lane < 2) { lane++; targetX = LANES[lane]; audio.clickSFX(); }
    if ((e.key === 'ArrowUp' || e.key === 'w') && !isJumping) { isJumping = true; velY = 0.3; audio.jumpSFX(); }
    if ((e.key === 'ArrowDown' || e.key === 's') && !isSliding) { isSliding = true; slideTimer = 25; if (isJumping) velY = -0.4; audio.slideSFX(); }
});

document.getElementById('startBtn').onclick = startGame;
document.getElementById('retryBtn').onclick = startGame;

// --- LOOP & ANIMATION ---
let runTime = 0;
function animate() {
    requestAnimationFrame(animate);
    runTime += 0.1;

    if (gameState === 'LOBBY') {
        player.root.position.set(0, 0, 0);
        player.root.rotation.y = Math.PI;
        camera.position.set(0, 2.2, -4.5);
        camera.lookAt(0, 1.2, 0);
    } else if (gameState === 'RUNNING') {
        speed += 0.0001; score += speed * 0.8;
        document.getElementById('scoreVal').innerText = Math.floor(score);
        document.getElementById('coinCount').innerText = coinCount;

        player.root.position.x += (targetX - player.root.position.x) * 0.25;
        player.root.rotation.y = 0;

        if (isJumping) {
            playerY += velY; velY -= 0.016;
            if (playerY <= 0) { playerY = 0; isJumping = false; }
        }
        player.root.position.y = playerY;

        if (isSliding) {
            slideTimer--; player.torso.rotation.x = -1.2;
            if (slideTimer <= 0) { isSliding = false; player.torso.rotation.x = 0; }
        }

        // Running Anim
        if (!isJumping && !isSliding) {
            player.armL.rotation.x = Math.sin(runTime) * 0.8;
            player.armR.rotation.x = -Math.sin(runTime) * 0.8;
            player.legL.rotation.x = -Math.sin(runTime) * 0.8;
            player.legR.rotation.x = Math.sin(runTime) * 0.8;
        }

        camera.position.set(player.root.position.x * 0.3, playerY + 3.5, player.root.position.z - 6.5);
        camera.lookAt(player.root.position.x * 0.5, playerY + 1.5, player.root.position.z + 10);

        // Move & Check Obstacles
        for (let i = obstacles.length - 1; i >= 0; i--) {
            let obs = obstacles[i];
            obs.position.z -= speed * 12 * 0.016 * 60;

            if (Math.abs(obs.position.z - player.root.position.z) < 1.2 && Math.abs(obs.position.x - player.root.position.x) < 0.9) {
                if (obs.userData.type === 'hurdle' && playerY < 0.6) gameOver();
                if (obs.userData.type === 'train' && playerY < 2.5) gameOver();
            }
            if (obs.position.z < -10) { scene.remove(obs); obstacles.splice(i, 1); }
        }

        // Coins
        for (let i = coins.length - 1; i >= 0; i--) {
            let c = coins[i];
            c.position.z -= speed * 12 * 0.016 * 60;
            c.rotation.z += 0.05;
            if (Math.abs(c.position.z - player.root.position.z) < 1.0 && Math.abs(c.position.x - player.root.position.x) < 0.8) {
                scene.remove(c); coins.splice(i, 1); coinCount++; audio.coinSFX();
            } else if (c.position.z < -10) { scene.remove(c); coins.splice(i, 1); }
        }

        // Spawn Loop
        if (obstacles.length < 5) {
            let lastZ = obstacles.length > 0 ? obstacles[obstacles.length - 1].position.z : 40;
            let l = Math.floor(Math.random() * 3);
            spawnObstacle(lastZ + 35, l);
            spawnCoins(lastZ + 30, (l + 1) % 3);
        }
    }

    renderer.render(scene, camera);
}
animate();
          
