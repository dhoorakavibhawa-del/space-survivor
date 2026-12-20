const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const livesElement = document.getElementById("lives");
const bestElement = document.getElementById("best");

const overlay = document.getElementById("overlay");
const overlayIcon = document.getElementById("overlayIcon");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");

const W = canvas.width;
const H = canvas.height;

let running = false;
let score = 0;
let lives = 3;
let best = 0;
let lastTime = 0;
let enemyTimer = 0;
let shootTimer = 0;
let animationId = null;

try {
  best = Number(localStorage.getItem("galaxyWarBest")) || 0;
} catch (error) {
  best = 0;
}

bestElement.textContent = best;

const keys = {
  left: false,
  right: false,
  shoot: false
};

let player;
let bullets = [];
let enemies = [];
let particles = [];
let stars = [];

function createStars() {
  stars = [];

  for (let i = 0; i < 100; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      size: Math.random() * 2 + 0.5,
      speed: Math.random() * 35 + 15,
      alpha: Math.random() * 0.7 + 0.3
    });
  }
}

function resetGame() {
  score = 0;
  lives = 10;

  player = {
    x: W / 2,
    y: H - 75,
    width: 42,
    height: 48,
    speed: 340,
    invincible: 0
  };

  bullets = [];
  enemies = [];
  particles = [];

  enemyTimer = 0;
  shootTimer = 0;

  updateStats();
}

function updateStats() {
  scoreElement.textContent = score;
  livesElement.textContent = lives;
  bestElement.textContent = best;
}

function startGame() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId);
  }

  resetGame();
  running = true;
  lastTime = performance.now();

  overlay.classList.add("hidden");
  animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
  running = false;
  keys.left = false;
  keys.right = false;
  keys.shoot = false;

  if (score > best) {
    best = score;

    try {
      localStorage.setItem("galaxyWarBest", best);
    } catch (error) {
      // Game still works if storage is unavailable.
    }
  }

  updateStats();

  overlayIcon.textContent = "💥";
  overlayTitle.textContent = "GAME OVER";
  overlayText.innerHTML =
    "Your spaceship was destroyed!<br>" +
    "Your final score: <strong>" + score + "</strong><br>" +
    "Can you save the galaxy next time?";

  startButton.textContent = "PLAY AGAIN ↻";
  overlay.classList.remove("hidden");
}

function drawBackground(dt) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#080421");
  gradient.addColorStop(0.5, "#101044");
  gradient.addColorStop(1, "#030b24");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // Distant galaxy glow
  const glow = ctx.createRadialGradient(
    W * 0.5, H * 0.4, 10,
    W * 0.5, H * 0.4, 350
  );

  glow.addColorStop(0, "rgba(90, 35, 180, 0.18)");
  glow.addColorStop(1, "rgba(5, 5, 30, 0)");

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Moving stars
  for (const star of stars) {
    star.y += star.speed * dt;

    if (star.y > H) {
      star.y = 0;
      star.x = Math.random() * W;
    }

    ctx.globalAlpha = star.alpha;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function drawPlayer() {
  if (!player) return;

  if (player.invincible > 0 &&
      Math.floor(performance.now() / 100) % 2 === 0) {
    return;
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  // Engine flame
  const flame = 15 + Math.random() * 10;

  ctx.fillStyle = "#ff8c22";
  ctx.beginPath();
  ctx.moveTo(-10, 17);
  ctx.lineTo(0, 17 + flame);
  ctx.lineTo(10, 17);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffe66d";
  ctx.beginPath();
  ctx.moveTo(-5, 17);
  ctx.lineTo(0, 17 + flame * 0.65);
  ctx.lineTo(5, 17);
  ctx.closePath();
  ctx.fill();

  // Wings
  ctx.fillStyle = "#7045e8";
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(-27, 19);
  ctx.lineTo(-11, 15);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(10, -5);
  ctx.lineTo(27, 19);
  ctx.lineTo(11, 15);
  ctx.closePath();
  ctx.fill();

  // Main ship
  const shipGradient = ctx.createLinearGradient(0, -28, 0, 20);
  shipGradient.addColorStop(0, "#ffffff");
  shipGradient.addColorStop(0.4, "#5deaff");
  shipGradient.addColorStop(1, "#2560d8");

  ctx.fillStyle = shipGradient;
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.quadraticCurveTo(21, -7, 15, 18);
  ctx.lineTo(-15, 18);
  ctx.quadraticCurveTo(-21, -7, 0, -27);
  ctx.fill();

  // Cockpit
  ctx.fillStyle = "#173c88";
  ctx.beginPath();
  ctx.ellipse(0, -5, 7, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#b9ffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

function shoot() {
  bullets.push({
    x: player.x,
    y: player.y - 25,
    speed: 520,
    radius: 5
  });

  // Small shooting flash
  createParticles(player.x, player.y - 25, "#00f5ff", 3);
}

function spawnEnemy() {
  const size = 25 + Math.random() * 10;

  const colors = [
    "#ff4f91",
    "#a56bff",
    "#63e86f",
    "#ffae42",
    "#42d9ff"
  ];

  enemies.push({
    x: 35 + Math.random() * (W - 70),
    y: -35,
    size: size,
    speed: 75 + Math.random() * 65 + Math.min(score * 0.15, 100),
    wave: Math.random() * Math.PI * 2,
    color: colors[Math.floor(Math.random() * colors.length)]
  });
}

function drawEnemy(enemy) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // Antennas
  ctx.strokeStyle = enemy.color;
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(-9, -12);
  ctx.lineTo(-15, -22);
  ctx.moveTo(9, -12);
  ctx.lineTo(15, -22);
  ctx.stroke();

  // Alien body
  ctx.fillStyle = enemy.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, enemy.size, enemy.size * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 9, enemy.size * 0.58, enemy.size * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-9, -3, 6, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(9, -3, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#15152c";
  ctx.beginPath();
  ctx.arc(-8, -2, 3, 0, Math.PI * 2);
  ctx.arc(10, -2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = "#321044";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 5, 7, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
}

function createParticles(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 150 + 35;

    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: Math.random() * 4 + 2,
      color: color
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.vx *= 0.98;
    p.vy *= 0.98;

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function hitPlayer() {
  if (player.invincible > 0) return;

  lives--;
  player.invincible = 1.4;

  createParticles(player.x, player.y, "#ff4f91", 25);
  updateStats();

  if (lives <= 0) {
    endGame();
  }
}

function update(dt) {
  // Player movement
  if (keys.left) {
    player.x -= player.speed * dt;
  }

  if (keys.right) {
    player.x += player.speed * dt;
  }

  player.x = Math.max(28, Math.min(W - 28, player.x));

  if (player.invincible > 0) {
    player.invincible -= dt;
  }

  // Shooting
  shootTimer -= dt;

  if (keys.shoot && shootTimer <= 0) {
    shoot();
    shootTimer = 0.22;
  }

  // Spawn enemies
  enemyTimer -= dt;

  if (enemyTimer <= 0) {
    spawnEnemy();
    enemyTimer = Math.max(0.38, 1.05 - score * 0.002);
  }

  // Update bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].y -= bullets[i].speed * dt;

    if (bullets[i].y < -20) {
      bullets.splice(i, 1);
    }
  }

  // Update enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];

    enemy.y += enemy.speed * dt;
    enemy.x += Math.sin(enemy.y * 0.025 + enemy.wave) * 35 * dt;

    if (enemy.y > H + 35) {
      enemies.splice(i, 1);
      hitPlayer();

      if (!running) return;
      continue;
    }

    // Enemy hits player
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;

    if (Math.hypot(dx, dy) < enemy.size + 22) {
      enemies.splice(i, 1);
      hitPlayer();

      if (!running) return;
      continue;
    }

    // Bullet hits enemy
    for (let j = bullets.length - 1; j >= 0; j--) {
      const bullet = bullets[j];

      const bx = bullet.x - enemy.x;
      const by = bullet.y - enemy.y;

      if (Math.hypot(bx, by) < enemy.size + bullet.radius) {
        createParticles(enemy.x, enemy.y, enemy.color, 18);

        enemies.splice(i, 1);
        bullets.splice(j, 1);

        score += 10;
        updateStats();
        break;
      }
    }
  }

  updateParticles(dt);
}

function draw() {
  drawBackground(0);

  // Bullets
  for (const bullet of bullets) {
    ctx.shadowBlur = 15;
    ctx.shadowColor = "#00f5ff";
    ctx.fillStyle = "#8fffff";

    ctx.beginPath();
    ctx.roundRect(
      bullet.x - 3,
      bullet.y - 12,
      6,
      20,
      4
    );
    ctx.fill();
  }

  ctx.shadowBlur = 0;

  // Enemies
  for (const enemy of enemies) {
    drawEnemy(enemy);
  }

  drawParticles();
  drawPlayer();

  // Small game label
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "12px Arial";
  ctx.fillText("GALAXY DEFENSE", 16, 25);
}

function gameLoop(time) {
  if (!running) return;

  const dt = Math.min((time - lastTime) / 1000, 0.04);
  lastTime = time;

  update(dt);

  if (!running) {
    draw();
    return;
  }

  draw();
  animationId = requestAnimationFrame(gameLoop);
}

// Keyboard controls
window.addEventListener("keydown", function(event) {
  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    keys.left = true;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    keys.right = true;
  }

  if (event.code === "Space") {
    keys.shoot = true;
  }
});

window.addEventListener("keyup", function(event) {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    keys.left = false;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    keys.right = false;
  }

  if (event.code === "Space") {
    keys.shoot = false;
  }
});

// Mobile button controls
function holdButton(id, key) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", function(event) {
    event.preventDefault();
    keys[key] = true;

    if (button.setPointerCapture) {
      button.setPointerCapture(event.pointerId);
    }
  });

  function release() {
    keys[key] = false;
  }

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
  button.addEventListener("contextmenu", function(event) {
    event.preventDefault();
  });
}

holdButton("leftButton", "left");
holdButton("rightButton", "right");
holdButton("shootButton", "shoot");

// Start / restart
startButton.addEventListener("click", startGame);

// Initial screen
createStars();
resetGame();
draw();