const discoStage = document.querySelector("#disco-stage");
const stageStatus = document.querySelector("#stage-status");
const stageCount = document.querySelector("#stage-count");
const stageHint = document.querySelector("#stage-hint");
const spikeBed = document.querySelector("#spike-bed");
const itemOptions = Array.from(document.querySelectorAll(".item-picker input[type='checkbox']"));
const modeOptions = Array.from(document.querySelectorAll("input[name='fall-mode']"));
const itemTypes = {
  ball: { icon: "🪩" },
  banana: { icon: "🍌" },
  orange: { icon: "🍊" },
  apple: { icon: "🍎" },
  watermelon: { icon: "🍉" },
  grapes: { icon: "🍇" },
  coconut: { icon: "🥥" }
};
const itemSize = 46;
const pileCapacityLimit = 600;
const items = [];
let currentMode = "pile";
let isResetting = false;
let resetTimeout = null;
let fullPileTimeout = null;
let physicsFrame = null;
let lastPhysicsTime = 0;

function pileCapacity() {
  return pileCapacityLimit;
}

function updateStageCount() {
  if (currentMode === "pile") {
    stageCount.textContent = `${items.length} / ${pileCapacity()} items in the pile`;
  } else {
    stageCount.textContent = `${items.length} ${items.length === 1 ? "item" : "items"} in the air`;
  }
}

function selectedItems() {
  return itemOptions.filter((option) => option.checked).map((option) => option.value);
}

function scheduleFullPileExplosion() {
  if (fullPileTimeout !== null || isResetting) return;
  stageStatus.textContent = "The platform is full. Let the pile settle before the burst.";
  fullPileTimeout = window.setTimeout(() => {
    fullPileTimeout = null;
    triggerExplosion("The platform is completely full—here comes a colorful burst!");
  }, 2200);
}

function renderPileItem(item) {
  item.node.style.left = `${item.x - item.radius}px`;
  item.node.style.top = `${item.y - item.radius}px`;
  item.node.style.transform = `rotate(${item.rotation}rad)`;
}

function resolveItemCollision(first, second) {
  let differenceX = second.x - first.x;
  let differenceY = second.y - first.y;
  let distance = Math.hypot(differenceX, differenceY);
  const minimumDistance = first.radius + second.radius;
  if (distance >= minimumDistance) return;

  if (distance === 0) {
    const angle = Math.random() * Math.PI * 2;
    differenceX = Math.cos(angle);
    differenceY = Math.sin(angle);
    distance = 1;
  }

  const normalX = differenceX / distance;
  const normalY = differenceY / distance;
  const overlap = minimumDistance - distance;
  first.x -= normalX * overlap / 2;
  first.y -= normalY * overlap / 2;
  second.x += normalX * overlap / 2;
  second.y += normalY * overlap / 2;
  first.touching = true;
  second.touching = true;

  const relativeVelocity = (second.vx - first.vx) * normalX + (second.vy - first.vy) * normalY;
  if (relativeVelocity < 0) {
    const firstInverseMass = 1 / (first.radius * first.radius);
    const secondInverseMass = 1 / (second.radius * second.radius);
    const impulse = -(1 + 0.42) * relativeVelocity / (firstInverseMass + secondInverseMass);
    first.vx -= impulse * normalX * firstInverseMass;
    first.vy -= impulse * normalY * firstInverseMass;
    second.vx += impulse * normalX * secondInverseMass;
    second.vy += impulse * normalY * secondInverseMass;
  }
}

function simulatePile(deltaTime) {
  const bounds = discoStage.getBoundingClientRect();
  const floor = bounds.height - 21;
  const pileItems = items.filter((item) => item.mode === "pile");

  for (const item of pileItems) {
    item.touching = false;
    item.vy += 1250 * deltaTime;
    item.x += item.vx * deltaTime;
    item.y += item.vy * deltaTime;
    item.rotation += item.angularVelocity * deltaTime;
    item.vx *= 1 - 0.16 * deltaTime;
    item.angularVelocity *= 1 - 0.32 * deltaTime;

    if (item.x - item.radius < 0) {
      item.x = item.radius;
      item.vx = Math.abs(item.vx) * 0.72;
      item.touching = true;
    } else if (item.x + item.radius > bounds.width) {
      item.x = bounds.width - item.radius;
      item.vx = -Math.abs(item.vx) * 0.72;
      item.touching = true;
    }

    if (item.y - item.radius < 0) {
      item.y = item.radius;
      item.vy = Math.abs(item.vy) * 0.3;
      item.touching = true;
    }
    if (item.y + item.radius > floor) {
      item.y = floor - item.radius;
      if (item.vy > 65) item.vy = -item.vy * 0.28;
      else item.vy = 0;
      item.vx *= 0.82;
      item.touching = true;
    }
  }

  const cells = new Map();
  for (let index = 0; index < pileItems.length; index += 1) {
    const item = pileItems[index];
    const cellX = Math.floor(item.x / itemSize);
    const cellY = Math.floor(item.y / itemSize);
    const key = `${cellX},${cellY}`;
    const cell = cells.get(key);
    if (cell) cell.push(index);
    else cells.set(key, [index]);
  }

  for (let index = 0; index < pileItems.length; index += 1) {
    const item = pileItems[index];
    const cellX = Math.floor(item.x / itemSize);
    const cellY = Math.floor(item.y / itemSize);
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        const neighbors = cells.get(`${cellX + offsetX},${cellY + offsetY}`);
        if (!neighbors) continue;
        for (const neighborIndex of neighbors) {
          if (neighborIndex > index) resolveItemCollision(item, pileItems[neighborIndex]);
        }
      }
    }
  }

  for (const item of pileItems) {
    const speed = Math.hypot(item.vx, item.vy);
    if (item.touching && speed < 24) item.stillTime += deltaTime;
    else {
      item.stillTime = 0;
      item.resting = false;
    }
    if (item.stillTime > 0.55) {
      item.vx = 0;
      item.vy = 0;
      item.angularVelocity = 0;
      item.resting = true;
    } else if (speed > 30) {
      item.resting = false;
    }

    renderPileItem(item);
  }

  if (pileItems.length >= pileCapacity(bounds)) scheduleFullPileExplosion();
}

function runPilePhysics(timestamp) {
  if (isResetting || !items.some((item) => item.mode === "pile")) {
    physicsFrame = null;
    lastPhysicsTime = 0;
    return;
  }

  const deltaTime = lastPhysicsTime === 0 ? 1 / 60 : Math.min((timestamp - lastPhysicsTime) / 1000, 0.025);
  lastPhysicsTime = timestamp;
  simulatePile(deltaTime);
  updateStageCount();

  if (!isResetting && items.some((item) => item.mode === "pile")) {
    physicsFrame = window.requestAnimationFrame(runPilePhysics);
  } else {
    physicsFrame = null;
    lastPhysicsTime = 0;
  }
}

function startPilePhysics() {
  if (physicsFrame === null) {
    physicsFrame = window.requestAnimationFrame(runPilePhysics);
  }
}

function spawnFromClick(event) {
  if (isResetting) return;

  const chosenItems = selectedItems();
  if (chosenItems.length === 0) {
    stageStatus.textContent = "Choose at least one item above before clicking the space.";
    return;
  }

  const bounds = discoStage.getBoundingClientRect();
  const radius = itemSize / 2;
  const originX = Math.min(bounds.width - radius, Math.max(radius, event.clientX - bounds.left));
  const originY = Math.min(bounds.height - radius - 8, Math.max(radius + 4, event.clientY - bounds.top));
  const spreadRadius = Math.min(bounds.width * 0.42, 240);
  const batchSize = currentMode === "pile" ? Math.min(5, pileCapacity(bounds) - items.length) : 5;

  if (batchSize <= 0) {
    scheduleFullPileExplosion();
    return;
  }

  prepareAudioForPop();

  for (let index = 0; index < batchSize; index += 1) {
    const type = chosenItems[Math.floor(Math.random() * chosenItems.length)];
    const item = document.createElement("span");
    const typeInfo = itemTypes[type];
    item.className = "falling-item";
    item.setAttribute("aria-hidden", "true");
    item.dataset.type = type;

    const icon = document.createElement("span");
    icon.className = "falling-item-icon";
    icon.textContent = typeInfo.icon;
    item.append(icon);

    const itemRadius = radius;
    item.style.width = `${itemRadius * 2}px`;
    item.style.height = `${itemRadius * 2}px`;
    item.style.fontSize = `${itemRadius * 1.55}px`;
    discoStage.append(item);

    if (currentMode === "pile") {
      const angle = Math.random() * Math.PI * 2;
      const speed = 150 + Math.random() * 180;
      const itemData = {
        node: item,
        mode: "pile",
        x: originX + (Math.random() - 0.5) * 8,
        y: originY + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 135,
        radius: itemRadius,
        rotation: Math.random() * Math.PI * 2,
        angularVelocity: (Math.random() - 0.5) * 8,
        stillTime: 0,
        touching: false,
        resting: false,
        type
      };
      items.push(itemData);
      renderPileItem(itemData);
      continue;
    }

    const targetX = Math.min(bounds.width - itemRadius, Math.max(itemRadius, originX + (Math.random() - 0.5) * spreadRadius * 2));
    const destinationY = bounds.height - 85 - itemRadius;
    item.dataset.mode = "slice";
    item.style.left = `${targetX - itemRadius}px`;
    item.style.top = `${destinationY - itemRadius}px`;
    const itemData = { node: item, mode: "slice", type, radius: itemRadius };
    items.push(itemData);

    const horizontalDistance = originX - targetX;
    const fallDistance = originY - destinationY;
    const fall = item.animate([
      { opacity: 0, transform: `translate(${horizontalDistance}px, ${fallDistance}px) scale(0.25) rotate(-18deg)` },
      { opacity: 1, transform: `translate(${horizontalDistance * 0.82}px, ${fallDistance * 0.82 - 45}px) scale(1.2) rotate(18deg)`, offset: 0.14 },
      { opacity: 1, transform: `translate(${horizontalDistance * 0.32}px, ${fallDistance * 0.32 - 80}px) scale(1) rotate(-8deg)`, offset: 0.58 },
      { opacity: 1, transform: `translate(${horizontalDistance * 0.05}px, ${fallDistance * 0.05 - 5}px) scale(0.98) rotate(4deg)`, offset: 0.88 },
      { opacity: 1, transform: "translate(0, 0) scale(1) rotate(0)" }
    ], {
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 180 : 850 + Math.random() * 350,
      easing: "cubic-bezier(0.18, 0.7, 0.32, 1)",
      fill: "both"
    });
    fall.onfinish = () => {
      fall.cancel();
      sliceItem(itemData);
    };
  }

  updateStageCount();
  stageStatus.textContent = currentMode === "pile"
    ? "Your items burst from the click, bounce, and settle together."
    : "The chosen items will meet the spikes and gently break apart.";
  if (currentMode === "pile") startPilePhysics();
}

function sliceItem(item) {
  if (!items.includes(item)) return;
  const icon = item.node.querySelector(".falling-item-icon");
  if (icon) icon.remove();

  const leftHalf = document.createElement("span");
  const rightHalf = document.createElement("span");
  leftHalf.className = "item-half half-left";
  rightHalf.className = "item-half half-right";
  leftHalf.textContent = itemTypes[item.type].icon;
  rightHalf.textContent = itemTypes[item.type].icon;
  item.node.classList.add("being-sliced");
  item.node.append(leftHalf, rightHalf);

  let remainingHalves = 2;
  const removeHalf = () => {
    remainingHalves -= 1;
    if (remainingHalves === 0) {
      item.node.remove();
      const itemIndex = items.indexOf(item);
      if (itemIndex !== -1) items.splice(itemIndex, 1);
      updateStageCount();
    }
  };
  leftHalf.addEventListener("animationend", removeHalf, { once: true });
  rightHalf.addEventListener("animationend", removeHalf, { once: true });
}

function triggerExplosion(message = "The space is full—here comes a colorful burst!") {
  if (isResetting || items.length === 0) return;
  isResetting = true;
  window.clearTimeout(fullPileTimeout);
  fullPileTimeout = null;
  if (physicsFrame !== null) window.cancelAnimationFrame(physicsFrame);
  physicsFrame = null;
  lastPhysicsTime = 0;
  discoStage.classList.add("stage-resetting");
  stageStatus.textContent = message;
  playExplosionBang();

  for (const item of items) {
    item.node.classList.add("item-exploding");
    const spark = document.createElement("span");
    spark.className = "explosion-spark";
    spark.style.left = `${item.node.offsetLeft + item.radius}px`;
    spark.style.top = `${item.node.offsetTop + item.radius}px`;
    spark.style.setProperty("--spark-color", ["#ff63c3", "#ffe477", "#82eeff", "#bb8bff"][Math.floor(Math.random() * 4)]);
    spark.style.setProperty("--spark-x", `${Math.random() * 120 - 60}px`);
    spark.style.setProperty("--spark-y", `${Math.random() * 100 - 50}px`);
    discoStage.append(spark);
    spark.addEventListener("animationend", () => spark.remove(), { once: true });
  }

  window.clearTimeout(resetTimeout);
  resetTimeout = window.setTimeout(() => {
    for (const item of items) item.node.remove();
    items.length = 0;
    discoStage.classList.remove("stage-resetting");
    isResetting = false;
    resetTimeout = null;
    updateStageCount();
    stageStatus.textContent = "All clear. Click anywhere to start a new colorful cascade.";
  }, 850);
}

function clearItemsForModeChange() {
  window.clearTimeout(resetTimeout);
  resetTimeout = null;
  window.clearTimeout(fullPileTimeout);
  fullPileTimeout = null;
  if (physicsFrame !== null) window.cancelAnimationFrame(physicsFrame);
  physicsFrame = null;
  lastPhysicsTime = 0;
  for (const item of items) item.node.remove();
  discoStage.querySelectorAll(".explosion-spark").forEach((spark) => spark.remove());
  items.length = 0;
  isResetting = false;
  discoStage.classList.remove("stage-resetting");
}

function setMode(mode) {
  currentMode = mode;
  clearItemsForModeChange();
  discoStage.classList.toggle("slice-mode", mode === "slice");
  spikeBed.replaceChildren();

  if (mode === "slice") {
    for (let index = 0; index < 16; index += 1) {
      spikeBed.append(document.createElement("span"));
    }
    stageHint.textContent = "Click anywhere to burst items towards the spikes";
    stageStatus.textContent = "Items fall onto the spikes, split apart, and disappear.";
  } else {
    stageHint.textContent = "Click anywhere to burst items from that point";
    stageStatus.textContent = "Items will settle on the platform until it fills.";
  }

  updateStageCount();
}

discoStage.addEventListener("click", spawnFromClick);
for (const option of modeOptions) {
  option.addEventListener("change", () => {
    if (option.checked) setMode(option.value);
  });
}
setMode("pile");

const musicToggle = document.querySelector("#music-toggle");
const musicStatus = document.querySelector("#music-status");
const musicVolume = document.querySelector("#music-volume");
const musicVolumeValue = document.querySelector("#music-volume-value");
const riffNotes = [82.41, 82.41, 110.00, 82.41, 123.47, 110.00, 82.41, 98.00, 82.41, 82.41, 110.00, 123.47, 98.00, 110.00, 82.41, 123.47];
const activeVoices = new Set();
let audioContext = null;
let masterGain = null;
let beatInterval = null;
let riffStep = 0;
let musicPlaying = false;

function createAudioContext() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    throw new Error("This browser does not support generated audio.");
  }

  audioContext = new AudioContextConstructor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.18 * Number(musicVolume.value) / 100;

  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 8;
  compressor.ratio.value = 10;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.14;
  masterGain.connect(compressor);
  compressor.connect(audioContext.destination);
}

function prepareAudioForPop() {
  try {
    if (!audioContext || audioContext.state === "closed") createAudioContext();
    if (audioContext.state !== "running") {
      audioContext.resume().catch((error) => {
        stageStatus.textContent = "Sound effects could not start in this browser. The visual burst still works.";
        console.error("Pop sound could not start.", error);
      });
    }
  } catch (error) {
    stageStatus.textContent = "Sound effects are unavailable in this browser. The visual burst still works.";
    console.error("Pop sound could not start.", error);
  }
}

function trackVoice(oscillator, volume) {
  const voice = { oscillator, volume };
  activeVoices.add(voice);
  oscillator.addEventListener("ended", () => activeVoices.delete(voice), { once: true });
}

function playGuitarNote(frequency, duration = 0.17) {
  const now = audioContext.currentTime;
  const shape = audioContext.createWaveShaper();
  const curve = new Float32Array(44100);
  const distortion = 34;
  for (let index = 0; index < curve.length; index += 1) {
    const input = index * 2 / (curve.length - 1) - 1;
    curve[index] = (3 + distortion) * input * 20 * Math.PI / 180 /
      (Math.PI + distortion * Math.abs(input));
  }
  shape.curve = curve;
  shape.oversample = "4x";

  const filter = audioContext.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2200;
  filter.Q.value = 0.7;

  const volume = audioContext.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.46, now + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  for (const note of [frequency, frequency * 1.5]) {
    const oscillator = audioContext.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = note;
    oscillator.connect(shape);
    trackVoice(oscillator, volume);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  shape.connect(filter);
  filter.connect(volume);
  volume.connect(masterGain);
}

function playKick() {
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(145, now);
  oscillator.frequency.exponentialRampToValueAtTime(42, now + 0.13);
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(0.7, now + 0.006);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  oscillator.connect(volume);
  volume.connect(masterGain);
  trackVoice(oscillator, volume);
  oscillator.start(now);
  oscillator.stop(now + 0.25);
}

function playNoiseHit(cutoff, peak, duration) {
  const now = audioContext.currentTime;
  const frameCount = Math.floor(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = cutoff;
  const volume = audioContext.createGain();
  volume.gain.setValueAtTime(0.0001, now);
  volume.gain.exponentialRampToValueAtTime(peak, now + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter);
  filter.connect(volume);
  volume.connect(masterGain);
  trackVoice(source, volume);
  source.start(now);
  source.stop(now + duration);
}

function playExplosionBang() {
  if (!audioContext || audioContext.state !== "running") return;

  const now = audioContext.currentTime;
  const duration = 0.72;
  const frameCount = Math.floor(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  const rumble = audioContext.createBufferSource();
  rumble.buffer = buffer;
  const rumbleFilter = audioContext.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.setValueAtTime(1100, now);
  rumbleFilter.frequency.exponentialRampToValueAtTime(95, now + duration);
  const rumbleGain = audioContext.createGain();
  rumbleGain.gain.setValueAtTime(1.4, now);
  rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  rumble.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(masterGain);
  trackVoice(rumble, rumbleGain);
  rumble.start(now);
  rumble.stop(now + duration);

  const crack = audioContext.createBufferSource();
  crack.buffer = buffer;
  const crackFilter = audioContext.createBiquadFilter();
  crackFilter.type = "highpass";
  crackFilter.frequency.value = 700;
  const crackGain = audioContext.createGain();
  crackGain.gain.setValueAtTime(1.1, now);
  crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  crack.connect(crackFilter);
  crackFilter.connect(crackGain);
  crackGain.connect(masterGain);
  trackVoice(crack, crackGain);
  crack.start(now);
  crack.stop(now + 0.21);

  const bass = audioContext.createOscillator();
  const bassGain = audioContext.createGain();
  bass.type = "sine";
  bass.frequency.setValueAtTime(130, now);
  bass.frequency.exponentialRampToValueAtTime(36, now + 0.28);
  bassGain.gain.setValueAtTime(1.5, now);
  bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  bass.connect(bassGain);
  bassGain.connect(masterGain);
  trackVoice(bass, bassGain);
  bass.start(now);
  bass.stop(now + 0.35);
}

function playRockBeat() {
  const step = riffStep % riffNotes.length;
  const note = riffNotes[step];
  if (note) playGuitarNote(note);
  if (step % 4 === 0) playKick();
  if (step % 4 === 2) playNoiseHit(900, 0.27, 0.18);
  playNoiseHit(6500, step % 4 === 0 ? 0.12 : 0.055, 0.055);
  riffStep += 1;
}

async function startMusic() {
  try {
    if (!audioContext || audioContext.state === "closed") createAudioContext();
    await audioContext.resume();
    musicPlaying = true;
    musicToggle.textContent = "Pause rock music";
    musicStatus.textContent = "Fast, heavy rock is playing. Keep your device volume comfortable.";
    playRockBeat();
    beatInterval = window.setInterval(playRockBeat, 60000 / 160 / 2);
  } catch (error) {
    musicStatus.textContent = "Rock music could not start in this browser. You can still enjoy the disco space in silence.";
    console.error("Rock music could not start.", error);
  }
}

function pauseMusic() {
  musicPlaying = false;
  window.clearInterval(beatInterval);
  beatInterval = null;

  if (audioContext && audioContext.state === "running") {
    const now = audioContext.currentTime;
    for (const voice of activeVoices) {
      voice.volume.gain.cancelScheduledValues(now);
      voice.volume.gain.setTargetAtTime(0.0001, now, 0.04);
      voice.oscillator.stop(now + 0.2);
    }
    audioContext.suspend().catch((error) => {
      musicStatus.textContent = "The rock music could not be paused cleanly. Close this page to stop it.";
      console.error("Rock music could not be paused.", error);
    });
  }

  musicToggle.textContent = "Play heavy rock";
  musicStatus.textContent = "Rock music is paused.";
}

musicToggle.addEventListener("click", () => {
  if (musicPlaying) pauseMusic();
  else startMusic();
});

musicVolume.addEventListener("input", () => {
  musicVolumeValue.value = `${musicVolume.value}%`;
  musicVolumeValue.textContent = `${musicVolume.value}%`;
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(0.18 * Number(musicVolume.value) / 100, audioContext.currentTime, 0.04);
  }
});
