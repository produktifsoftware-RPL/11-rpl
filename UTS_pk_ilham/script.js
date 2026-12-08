
'use strict';

// ==========================================
// GALAXY STRIKE - SPACE COMBAT
// ==========================================

const $ = id => document.getElementById(id);

// THREE.JS
let scene, camera, renderer, clock;

// OBJECTS
let player;
let stars;
let planet;
let moon;
let ring;
let engineFlames = [];

let bullets = [];
let meteors = [];
let explosions = [];

// GAME DATA
let score = 0;
let lives = 3;
let level = 1;
let best = 0;

let playing = false;
let paused = false;
let ready = false;

let moveLeft = false;
let moveRight = false;
let firing = false;

let elapsed = 0;
let spawnTimer = 0;
let fireTimer = 0;
let invulnerable = 0;
let toastTimer = 0;

let audio = null;
let lastTime = 0;
let animationId = null;

// ==========================================
// STORAGE
// ==========================================

function getBest() {
    try {
        return Number(localStorage.getItem('galaxyStrikeBest')) || 0;
    } catch (e) {
        return 0;
    }
}

function saveBest() {
    try {
        localStorage.setItem('galaxyStrikeBest', String(best));
    } catch (e) {}
}

// ==========================================
// THREE.JS INITIALIZATION
// ==========================================

function initializeGame() {

    scene = new THREE.Scene();

    scene.background = new THREE.Color(0x020611);

    scene.fog = new THREE.FogExp2(0x030817, 0.003);

    camera = new THREE.PerspectiveCamera(
        58,
        window.innerWidth / window.innerHeight,
        0.1,
        500
    );

    camera.position.set(0, 7.2, 15.5);
    camera.lookAt(0, 0, -9);

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
    });

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 1.7)
    );

    if ('outputColorSpace' in renderer) {
        renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else {
        renderer.outputEncoding = THREE.sRGBEncoding;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    $('game').prepend(renderer.domElement);

    clock = new THREE.Clock();

    createLighting();
    createStars();
    createEnvironment();
    createPlayer();

    best = getBest();

    updateHUD();

    window.addEventListener('resize', resizeGame);

    ready = true;

    $('loading').classList.add('hidden');
    $('overlay').classList.remove('hidden');

    animate(performance.now());
}

// ==========================================
// LIGHTING
// ==========================================

function createLighting() {

    const ambient = new THREE.HemisphereLight(
        0x9dbbff,
        0x101426,
        1.4
    );

    scene.add(ambient);

    const key = new THREE.DirectionalLight(
        0x9acfff,
        2
    );

    key.position.set(-5, 10, 8);
    scene.add(key);

    const rim = new THREE.PointLight(
        0x277dff,
        2.5,
        75
    );

    rim.position.set(8, 3, -12);
    scene.add(rim);

    const purple = new THREE.PointLight(
        0x8c3cff,
        2.1,
        85
    );

    purple.position.set(-13, -2, -22);
    scene.add(purple);
}

// ==========================================
// STAR FIELD
// ==========================================

function createStars() {

    const geo = new THREE.BufferGeometry();

    const positions = [];
    const colors = [];

    for (let i = 0; i < 2600; i++) {

        positions.push(
            (Math.random() - 0.5) * 170,
            (Math.random() - 0.5) * 100,
            -Math.random() * 180
        );

        const color = new THREE.Color().setHSL(
            0.52 + Math.random() * 0.16,
            0.35,
            0.65 + Math.random() * 0.35
        );

        colors.push(color.r, color.g, color.b);
    }

    geo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );

    geo.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(colors, 3)
    );

    stars = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
            size: 0.13,
            vertexColors: true,
            transparent: true,
            opacity: 0.9
        })
    );

    scene.add(stars);
}

// ==========================================
// PLANETS
// ==========================================

function makePlanet(radius, color, emissive, x, y, z) {

    const group = new THREE.Group();

    const material = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.92,
        metalness: 0.04,
        emissive: emissive,
        emissiveIntensity: 0.18
    });

    const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 48, 32),
        material
    );

    group.add(sphere);

    const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.045, 40, 28),
        new THREE.MeshBasicMaterial({
            color: 0x4c8dff,
            transparent: true,
            opacity: 0.1,
            side: THREE.BackSide
        })
    );

    group.add(atmosphere);

    group.position.set(x, y, z);

    scene.add(group);

    return group;
}

function createEnvironment() {

    planet = makePlanet(
        5.7, 0x263c70, 0x101e48,
        18, 8, -48
    );

    moon = makePlanet(
        1.45, 0x9a91a3, 0x252039,
        -17, -5, -34
    );

    ring = new THREE.Mesh(
        new THREE.RingGeometry(7.1, 9.2, 96),
        new THREE.MeshBasicMaterial({
            color: 0x658bc9,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.32
        })
    );

    ring.rotation.x = Math.PI / 2.7;
    ring.rotation.y = -0.25;
    ring.position.copy(planet.position);

    scene.add(ring);

    for (let i = 0; i < 13; i++) {

        const cloud = new THREE.Mesh(
            new THREE.SphereGeometry(1, 16, 12),
            new THREE.MeshBasicMaterial({
                color: i % 2 ? 0x342b91 : 0x123d80,
                transparent: true,
                opacity: 0.055,
                depthWrite: false
            })
        );

        cloud.position.set(
            (Math.random() - 0.5) * 55,
            (Math.random() - 0.5) * 28,
            -35 - Math.random() * 55
        );

        cloud.scale.set(
            5 + Math.random() * 9,
            2 + Math.random() * 5,
            1.5 + Math.random() * 3
        );

        scene.add(cloud);
    }

    const lane = new THREE.GridHelper(
        90, 45, 0x1d5790, 0x123052
    );

    lane.position.set(0, -4.2, -28);
    lane.material.transparent = true;
    lane.material.opacity = 0.18;

    scene.add(lane);

    for (const x of [-7.5, 7.5]) {

        const line = new THREE.Mesh(
            new THREE.BoxGeometry(0.035, 0.025, 95),
            new THREE.MeshBasicMaterial({
                color: 0x2587c8,
                transparent: true,
                opacity: 0.35
            })
        );

        line.position.set(x, -3.9, -35);
        scene.add(line);
    }
}

// ==========================================
// CREATE MESH HELPER
// ==========================================

function createMesh(
    geo, mat, parent,
    x = 0, y = 0, z = 0,
    rx = 0, ry = 0, rz = 0
) {

    const mesh = new THREE.Mesh(geo, mat);

    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);

    parent.add(mesh);

    return mesh;
}

// ==========================================
// PLAYER SPACESHIP
// ==========================================

function createPlayer() {

    player = new THREE.Group();

    scene.add(player);

    player.position.set(0, -0.2, 5.2);

    const shipMat = new THREE.MeshStandardMaterial({
        color: 0x9baec7,
        metalness: 0.82,
        roughness: 0.27
    });

    const darkMat = new THREE.MeshStandardMaterial({
        color: 0x172c49,
        metalness: 0.8,
        roughness: 0.3
    });

    const blueMat = new THREE.MeshStandardMaterial({
        color: 0x167fc2,
        metalness: 0.72,
        roughness: 0.25,
        emissive: 0x062a55
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x42c9ff,
        metalness: 0.55,
        roughness: 0.08,
        transparent: true,
        opacity: 0.82,
        clearcoat: 1,
        emissive: 0x073f70
    });

    // BODY
    createMesh(
        new THREE.CylinderGeometry(0.34, 0.56, 2.65, 12),
        shipMat,
        player,
        0, 0, 0,
        Math.PI / 2
    );

    // NOSE
    createMesh(
        new THREE.ConeGeometry(0.36, 1.25, 12),
        shipMat,
        player,
        0, 0, -1.85,
        -Math.PI / 2
    );

    // CENTER
    createMesh(
        new THREE.BoxGeometry(0.25, 0.17, 1.7),
        darkMat,
        player,
        0, -0.03, 0.65
    );

    // WINGS
    const shape = new THREE.Shape();

    shape.moveTo(0, 0);
    shape.lineTo(2.65, 0.18);
    shape.lineTo(1.15, 0.85);
    shape.lineTo(0.15, 0.7);
    shape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.06,
        bevelThickness: 0.04
    });

    createMesh(
        wingGeo, blueMat, player,
        -0.35, -0.04, -0.05
    );

    createMesh(
        wingGeo, blueMat, player,
        0.35, -0.04, -0.05,
        0, Math.PI, 0
    );

    // COCKPIT
    const cockpit = createMesh(
        new THREE.SphereGeometry(0.31, 24, 16),
        glassMat,
        player,
        0, 0.28, -0.48
    );

    cockpit.scale.set(0.78, 0.65, 1.75);

    // ENGINES
    for (const side of [-1, 1]) {

        createMesh(
            new THREE.CylinderGeometry(0.18, 0.23, 0.9, 16),
            darkMat,
            player,
            side * 0.48, -0.02, 1.15,
            Math.PI / 2
        );

        createMesh(
            new THREE.CylinderGeometry(0.12, 0.16, 0.16, 16),
            new THREE.MeshBasicMaterial({
                color: 0x42dfff
            }),
            player,
            side * 0.48, -0.02, 1.62,
            Math.PI / 2
        );

        createMesh(
            new THREE.BoxGeometry(0.12, 0.16, 1.05),
            shipMat,
            player,
            side * 0.95, 0.06, 0.45,
            0, 0, side * 0.12
        );

        createMesh(
            new THREE.BoxGeometry(0.09, 0.08, 0.75),
            new THREE.MeshBasicMaterial({
                color: 0xffbd62
            }),
            player,
            side * 1.1, 0.12, -0.18,
            0, 0, side * 0.08
        );

        const flame = createMesh(
            new THREE.ConeGeometry(0.18, 0.95, 12),
            new THREE.MeshBasicMaterial({
                color: 0x32cfff,
                transparent: true,
                opacity: 0.9
            }),
            player,
            side * 0.48, 0, 1.95,
            Math.PI / 2
        );

        engineFlames.push(flame);
    }

    createMesh(
        new THREE.BoxGeometry(0.16, 0.55, 0.68),
        blueMat,
        player,
        0, 0.38, 0.75,
        -0.2
    );

    const glow = new THREE.PointLight(
        0x28aaff, 2.2, 7
    );

    glow.position.set(0, 0, 2.2);

    player.add(glow);
}

// ==========================================
// AUDIO
// ==========================================

function tone(
    frequency = 500,
    duration = 0.09,
    type = 'sawtooth',
    volume = 0.04
) {

    try {

        audio ||= new (
            window.AudioContext ||
            window.webkitAudioContext
        )();

        if (audio.state === 'suspended') {
            audio.resume();
        }

        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        oscillator.type = type;

        oscillator.frequency.setValueAtTime(
            frequency,
            audio.currentTime
        );

        gain.gain.setValueAtTime(
            volume,
            audio.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audio.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start();
        oscillator.stop(audio.currentTime + duration);

    } catch (e) {}
}

// ==========================================
// HUD
// ==========================================

function updateHUD() {

    $('score').textContent =
        String(score).padStart(4, '0');

    $('level').textContent =
        String(level).padStart(2, '0');

    $('lives').textContent =
        '◆ '.repeat(lives).trim() +
        (lives < 3 ? ' ◇ '.repeat(3 - lives).trim() : '');

    if (score > best) {
        best = score;
        saveBest();
    }

    $('best').textContent =
        String(best).padStart(4, '0');
}

// ==========================================
// LASER SYSTEM
// ==========================================

function makeLaser(x, z) {

    const group = new THREE.Group();

    const core = new THREE.MeshBasicMaterial({
        color: 0x65f6ff
    });

    const glow = new THREE.MeshBasicMaterial({
        color: 0x1bbfff,
        transparent: true,
        opacity: 0.22,
        depthWrite: false
    });

    createMesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1.65, 10),
        core,
        group,
        0, 0, 0,
        Math.PI / 2
    );

    createMesh(
        new THREE.CylinderGeometry(0.12, 0.12, 1.5, 8),
        glow,
        group,
        0, 0, 0,
        Math.PI / 2
    );

    group.position.set(x, 0, z);

    scene.add(group);

    bullets.push(group);
}

function shoot() {

    makeLaser(player.position.x - 0.27, player.position.z - 1.1);
    makeLaser(player.position.x + 0.27, player.position.z - 1.1);

    tone(780, 0.055, 'square', 0.025);
}

// ==========================================
// ASTEROID SYSTEM
// ==========================================

function asteroidGeometry(size) {

    const geo = new THREE.IcosahedronGeometry(size, 2);

    const positions = geo.attributes.position;

    for (let i = 0; i < positions.count; i++) {

        const n = 1 + (Math.random() - 0.5) * 0.24;

        positions.setXYZ(
            i,
            positions.getX(i) * n,
            positions.getY(i) * n,
            positions.getZ(i) * n
        );
    }

    geo.computeVertexNormals();

    return geo;
}

function createMeteor() {

    const size = 0.48 + Math.random() * 0.82;

    const rock = new THREE.Group();

    const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
            0.09 + Math.random() * 0.07,
            0.12,
            0.34 + Math.random() * 0.16
        ),
        roughness: 1,
        metalness: 0.05,
        flatShading: true
    });

    rock.add(
        new THREE.Mesh(
            asteroidGeometry(size),
            material
        )
    );

    // CRATERS
    for (let i = 0; i < 7; i++) {

        const a = Math.random() * Math.PI * 2;
        const b = Math.acos(2 * Math.random() - 1);

        const normal = new THREE.Vector3(
            Math.sin(b) * Math.cos(a),
            Math.cos(b),
            Math.sin(b) * Math.sin(a)
        );

        const crater = createMesh(
            new THREE.SphereGeometry(
                size * (0.09 + Math.random() * 0.06),
                8, 6
            ),
            new THREE.MeshStandardMaterial({
                color: 0x252936,
                roughness: 1
            }),
            rock,
            normal.x * size * 0.91,
            normal.y * size * 0.91,
            normal.z * size * 0.91
        );

        crater.scale.set(1, 0.45, 1);
        crater.lookAt(normal);
    }

    rock.position.set(
        (Math.random() - 0.5) * 13,
        (Math.random() - 0.5) * 4.4,
        -42
    );

    rock.rotation.set(
        Math.random() * 6,
        Math.random() * 6,
        Math.random() * 6
    );

    rock.userData = {
        speed: 0.105 + level * 0.025 + Math.random() * 0.055,
        radius: size
    };

    scene.add(rock);

    meteors.push(rock);
}

// ==========================================
// EXPLOSION SYSTEM
// ==========================================

function burst(position, color = 0xffa94f, count = 22) {

    const group = new THREE.Group();

    group.position.copy(position);

    scene.add(group);

    for (let i = 0; i < count; i++) {

        const particle = createMesh(
            new THREE.SphereGeometry(
                0.045 + Math.random() * 0.07,
                6, 6
            ),
            new THREE.MeshBasicMaterial({
                color: i % 3 === 0 ? 0x61eaff : color
            }),
            group
        );

        particle.userData.velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 0.42,
            (Math.random() - 0.5) * 0.42,
            (Math.random() - 0.5) * 0.42
        );
    }

    explosions.push({
        group,
        life: 34
    });
}

// ==========================================
// CLEANUP
// ==========================================

function disposeObject(object) {

    object.traverse(child => {

        if (child.geometry) {
            child.geometry.dispose();
        }

        if (child.material) {

            const materials = Array.isArray(child.material)
                ? child.material
                : [child.material];

            materials.forEach(material => material.dispose());
        }
    });

    scene.remove(object);
}

function removeAt(array, index) {

    const object = array[index];

    disposeObject(object);

    array.splice(index, 1);
}

function clearObjects() {

    bullets.forEach(disposeObject);
    meteors.forEach(disposeObject);
    explosions.forEach(e => disposeObject(e.group));

    bullets = [];
    meteors = [];
    explosions = [];
}

// ==========================================
// UPDATE LASERS
// ==========================================

function updateBullets(dt) {

    for (let i = bullets.length - 1; i >= 0; i--) {

        const bullet = bullets[i];

        bullet.position.z -= 0.92 * dt * 60;

        let hit = false;

        for (let j = meteors.length - 1; j >= 0; j--) {

            const meteor = meteors[j];

            const distance = bullet.position.distanceTo(
                meteor.position
            );

            if (distance < meteor.userData.radius + 0.48) {

                const position = meteor.position.clone();

                burst(position, 0xffa34a, 18);

                removeAt(meteors, j);
                removeAt(bullets, i);

                score += 10;

                updateHUD();

                tone(220, 0.13, 'triangle', 0.04);

                hit = true;

                break;
            }
        }

        if (!hit && bullet.position.z < -55) {
            removeAt(bullets, i);
        }
    }
}

// ==========================================
// UPDATE ASTEROIDS
// ==========================================

function updateMeteors(dt) {

    for (let i = meteors.length - 1; i >= 0; i--) {

        const meteor = meteors[i];

        meteor.position.z +=
            meteor.userData.speed * dt * 60;

        meteor.rotation.x += 0.009 * dt * 60;
        meteor.rotation.y += 0.013 * dt * 60;

        const dx = meteor.position.x - player.position.x;
        const dy = meteor.position.y - player.position.y;
        const dz = meteor.position.z - player.position.z;

        const collided =
            Math.hypot(dx, dy) <
                meteor.userData.radius + 0.72 &&
            Math.abs(dz) <
                meteor.userData.radius + 0.8;

        if (collided && invulnerable <= 0) {

            const position = player.position.clone();

            burst(position, 0x36bfff, 35);

            removeAt(meteors, i);

            lives--;

            invulnerable = 1.1;

            updateHUD();

            tone(95, 0.38, 'sawtooth', 0.08);

            if (lives <= 0) {
                gameOver();
                return;
            }

        } else if (meteor.position.z > 11) {

            removeAt(meteors, i);
        }
    }
}

// ==========================================
// UPDATE EXPLOSIONS
// ==========================================

function updateEffects(dt) {

    for (let i = explosions.length - 1; i >= 0; i--) {

        const effect = explosions[i];

        effect.group.children.forEach(particle => {

            particle.position.addScaledVector(
                particle.userData.velocity,
                dt * 60
            );

            particle.scale.multiplyScalar(
                Math.pow(0.955, dt * 60)
            );
        });

        effect.life -= dt * 60;

        if (effect.life <= 0) {

            disposeObject(effect.group);

            explosions.splice(i, 1);
        }
    }
}

// ==========================================
// LEVEL SYSTEM
// ==========================================

function updateLevel() {

    const next = Math.floor(score / 100) + 1;

    if (next > level) {

        level = next;

        updateHUD();

        $('levelToast').textContent =
            'SECTOR ' + String(level).padStart(2, '0');

        $('levelToast').style.opacity = 1;

        toastTimer = 1.5;

        tone(620, 0.25, 'sine', 0.05);
    }

    if (toastTimer > 0) {

        toastTimer -= 1 / 60;

        if (toastTimer <= 0) {
            $('levelToast').style.opacity = 0;
        }
    }
}

// ==========================================
// MAIN GAME UPDATE
// ==========================================

function updateGame(dt) {

    if (!playing || paused) return;

    elapsed += dt;

    // INVULNERABILITY
    if (invulnerable > 0) {

        invulnerable = Math.max(0, invulnerable - dt);

        player.visible = Math.floor(elapsed * 13) % 2 === 0;

    } else {

        player.visible = true;
    }

    // PLAYER MOVEMENT
    const moveSpeed = 11.4;

    if (moveLeft) {
        player.position.x -= moveSpeed * dt;
    }

    if (moveRight) {
        player.position.x += moveSpeed * dt;
    }

    player.position.x = THREE.MathUtils.clamp(
        player.position.x,
        -6.2,
        6.2
    );

    // TILT
    const targetTilt =
        moveLeft ? 0.28 :
        moveRight ? -0.28 : 0;

    player.rotation.z = THREE.MathUtils.lerp(
        player.rotation.z,
        targetTilt,
        Math.min(1, dt * 8)
    );

    player.rotation.x = Math.sin(elapsed * 2) * 0.018;

    player.position.y =
        -0.2 + Math.sin(elapsed * 2.8) * 0.07;

    // ENGINE
    engineFlames.forEach((flame, i) => {

        flame.scale.y =
            0.75 + Math.sin(elapsed * 24 + i) * 0.18;
    });

    // FIRING
    fireTimer += dt;

    if (firing && fireTimer >= 0.18) {

        shoot();

        fireTimer = 0;
    }

    // METEOR SPAWN
    spawnTimer += dt;

    const interval = Math.max(
        0.28,
        1.03 - level * 0.045
    );

    if (spawnTimer >= interval) {

        createMeteor();

        spawnTimer = 0;
    }

    // STARS MOVEMENT
    const positions = stars.geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {

        let z = positions.getZ(i) + 14 * dt;

        if (z > 14) {
            z = -180;
        }

        positions.setZ(i, z);
    }

    positions.needsUpdate = true;

    stars.rotation.z += dt * 0.003;

    // PLANETS
    planet.rotation.y += dt * 0.012;
    moon.rotation.y -= dt * 0.009;

    // UPDATE OBJECTS
    updateBullets(dt);
    updateMeteors(dt);
    updateEffects(dt);

    updateLevel();
}

// ==========================================
// START GAME
// ==========================================

function startGame() {

    if (!ready) return;

    clearObjects();

    score = 0;
    lives = 3;
    level = 1;

    spawnTimer = 0;
    fireTimer = 0;
    elapsed = 0;
    invulnerable = 0;
    toastTimer = 0;

    player.position.set(0, -0.2, 5.2);

    player.rotation.set(0, 0, 0);

    player.visible = true;

    moveLeft = false;
    moveRight = false;
    firing = false;

    paused = false;
    playing = true;

    $('levelToast').style.opacity = 0;

    updateHUD();

    $('panelTitle').textContent = 'GALAXY STRIKE';

    $('panelText').textContent =
        'Misi dimulai! Hancurkan asteroid dan lindungi kapal tempurmu.';

    $('startBtn').textContent = '▶ MULAI MISI';

    $('overlay').classList.add('hidden');

    tone(520, 0.22, 'sine', 0.06);
}

// ==========================================
// GAME OVER
// ==========================================

function gameOver() {

    playing = false;
    paused = false;

    moveLeft = false;
    moveRight = false;
    firing = false;

    player.visible = true;

    updateHUD();

    $('panelTitle').textContent = 'MISSION FAILED';

    $('panelText').innerHTML =
        'Kapal tempur kehilangan seluruh shield.' +
        '<br><br>Skor akhir: <b>' + score + '</b>' +
        '<br>Rekor terbaik: <b>' + best + '</b>' +
        '<br><br>Siap mencoba misi lagi?';

    $('startBtn').textContent = '↻ COBA LAGI';

    $('overlay').classList.remove('hidden');
}

// ==========================================
// PAUSE
// ==========================================

function pauseGame() {

    if (!playing || paused) return;

    paused = true;

    moveLeft = false;
    moveRight = false;
    firing = false;

    $('panelTitle').textContent = 'MISSION PAUSED';

    $('panelText').textContent =
        'Misi sedang dijeda. Tekan lanjutkan untuk kembali bermain.';

    $('startBtn').textContent = '▶ LANJUTKAN';

    $('overlay').classList.remove('hidden');
}

// ==========================================
// RESUME
// ==========================================

function resumeGame() {

    if (!playing || !paused) return;

    paused = false;

    $('overlay').classList.add('hidden');
}

// ==========================================
// BUTTON EVENTS
// ==========================================

$('startBtn').addEventListener('click', () => {

    if (paused) {
        resumeGame();
    } else {
        startGame();
    }
});

$('pause').addEventListener('click', () => {

    if (paused) {
        resumeGame();
    } else {
        pauseGame();
    }
});

// ==========================================
// KEYBOARD
// ==========================================

document.addEventListener('keydown', e => {

    if (
        ['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
        e.preventDefault();
    }

    if (e.repeat && e.code === 'Escape') return;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        moveLeft = true;
    }

    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        moveRight = true;
    }

    if (e.code === 'Space') {
        firing = true;
    }

    if (e.code === 'Escape' && playing) {

        if (paused) {
            resumeGame();
        } else {
            pauseGame();
        }
    }
});

document.addEventListener('keyup', e => {

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        moveLeft = false;
    }

    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        moveRight = false;
    }

    if (e.code === 'Space') {
        firing = false;
    }
});

// ==========================================
// MOBILE POINTER CONTROLS
// ==========================================

function holdButton(id, down, up) {

    const element = $(id);

    element.addEventListener('pointerdown', e => {

        e.preventDefault();

        element.setPointerCapture(e.pointerId);

        down();
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(event => {

        element.addEventListener(event, e => {
            up();
        });
    });

    element.addEventListener('contextmenu', e => {
        e.preventDefault();
    });
}

holdButton(
    'left',
    () => moveLeft = true,
    () => moveLeft = false
);

holdButton(
    'right',
    () => moveRight = true,
    () => moveRight = false
);

holdButton(
    'fire',
    () => firing = true,
    () => firing = false
);

// ==========================================
// WINDOW EVENTS
// ==========================================

window.addEventListener('blur', () => {

    moveLeft = false;
    moveRight = false;
    firing = false;

    if (playing && !paused) {
        pauseGame();
    }
});

function resizeGame() {

    if (!camera || !renderer) return;

    camera.aspect =
        window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 1.7)
    );
}

// ==========================================
// ANIMATION LOOP
// ==========================================

function animate(now) {

    animationId = requestAnimationFrame(animate);

    const dt = Math.min(
        Math.max((now - lastTime) / 1000, 0),
        0.04
    );

    lastTime = now;

    if (playing && !paused) {
        updateGame(dt);
    }

    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}

// ==========================================
// BOOT GAME
// ==========================================

function showError(error) {

    console.error('GALAXY STRIKE ERROR:', error);

    $('loading').classList.add('hidden');

    $('panelTitle').textContent = 'LOADING ERROR';

    $('panelText').textContent =
        'Game tidak dapat dimuat. Pastikan browser mendukung WebGL, ' +
        'koneksi internet aktif, dan Three.js berhasil dimuat.';

    $('startBtn').textContent = '↻ MUAT ULANG';

    $('startBtn').onclick = () => {
        location.reload();
    };

    $('overlay').classList.remove('hidden');
}

async function boot() {

    try {

        $('loading').classList.remove('hidden');

        if (!window.THREE) {

            const urls = [
                'https://unpkg.com/three@0.128.0/build/three.min.js',
                'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
            ];

            for (const url of urls) {

                try {

                    await new Promise((resolve, reject) => {

                        const script = document.createElement('script');

                        script.src = url;

                        script.onload = resolve;

                        script.onerror = reject;

                        document.head.appendChild(script);
                    });

                    if (window.THREE) break;

                } catch (e) {
                    console.warn('CDN cadangan gagal:', url);
                }
            }
        }

        if (!window.THREE) {
            throw new Error('Three.js gagal dimuat.');
        }

        initializeGame();

    } catch (error) {

        showError(error);
    }
}

// ==========================================
// START APPLICATION
// ==========================================

boot();
