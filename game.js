// Audio and game state variables
let song; // The currently loaded song
let amplitude; // For measuring volume levels
let fft; // Fast Fourier Transform for frequency analysis
let isPlaying = false; // Track if the game is currently playing
let score = 0; // Player's current score
let combo = 0; // Current combo multiplier
let hitObjects = []; // Array of circles to hit
let particles = []; // Visual effect particles
let beatThreshold = 0.3; // Sensitivity for beat detection
let lastBeatTime = 0; // Time of the last detected beat
let beatInterval = 500; // milliseconds between beats - helps prevent double detection
let gameStartTime = 0; // When the game started
let songDuration = 0; // Total length of the song in milliseconds
let spectrum = []; // Current frequency spectrum data
let waveformData = []; // Waveform visualization data
let currentFileName = ""; // Name of the loaded file

// Beat detection variables for different frequency ranges
let beatDetectMid; // Detects beats in mid frequencies (snare/vocals)
let beatDetectLow; // Detects beats in low frequencies (bass/kick)
let beatDetectHigh; // Detects beats in high frequencies (hi-hats/cymbals)
let peakDetect; // General peak detection across all frequencies
let beatMap = []; // Array of detected beats with timing info
let isAnalyzing = false; // Whether we're currently analyzing a song
let analysisProgress = 0; // Progress of song analysis (0-100)

// Hit object class - represents a circle that needs to be clicked
class HitObject {
    constructor(x, y, time, size = 80) {
        this.x = x; // X position on screen
        this.y = y; // Y position on screen
        this.time = time; // When this circle should be hit (in ms)
        this.size = size; // Diameter of the circle
        this.approachCircleSize = size * 3; // Starting size of approach circle
        this.hit = false; // Whether the circle was successfully hit
        this.missed = false; // Whether the player missed this circle
        this.perfectWindow = 50; // ms - Time window for perfect hit
        this.goodWindow = 100; // ms - Time window for good hit
        this.okWindow = 150; // ms - Time window for ok hit
    }
    
    // Update the circle's state based on current song time
    update(currentTime) {
        let timeToHit = this.time - currentTime; // How long until this circle should be hit
        
        // Update approach circle (extended timing for better visibility)
        if (timeToHit > 0 && timeToHit < 1500) {
            this.approachCircleSize = map(timeToHit, 1500, 0, this.size * 3, this.size);
        }
        
        // Check if missed
        if (timeToHit < -this.okWindow && !this.hit) {
            this.missed = true;
            combo = 0;
            updateUI();
        }
    }
    
    // Draw the circle on screen
    draw(currentTime) {
        if (this.hit || this.missed) return; // Don't draw if already processed
        
        let timeToHit = this.time - currentTime;
        
        // Only draw if within visible time window (increased window for better visibility)
        if (timeToHit < 2000 && timeToHit > -300) {
            push();
            translate(this.x, this.y);
            
            // Draw approach circle
            noFill();
            strokeWeight(5);
            stroke(255, 100, 150, 200);
            circle(0, 0, this.approachCircleSize);
            
            // Draw hit circle with gradient effect
            // Outer ring
            fill(30, 30, 40);
            stroke(255, 255, 255, 250);
            strokeWeight(4);
            circle(0, 0, this.size);
            
            // Inner circle
            fill(50, 50, 60);
            noStroke();
            circle(0, 0, this.size * 0.8);
            
            // Center dot
            fill(255, 100, 150);
            circle(0, 0, this.size * 0.3);
            
            pop();
        }
    }
    
    // Check if the player clicked on this circle
    checkHit(mx, my, currentTime) {
        let d = dist(mx, my, this.x, this.y); // Distance from mouse to circle center
        if (d < this.size / 2 && !this.hit) { // If mouse is inside circle
            let timeDiff = Math.abs(this.time - currentTime);
            
            if (timeDiff <= this.perfectWindow) {
                score += 300;
                combo++;
                createHitEffect(this.x, this.y, "PERFECT", color(255, 215, 0));
            } else if (timeDiff <= this.goodWindow) {
                score += 100;
                combo++;
                createHitEffect(this.x, this.y, "GOOD", color(100, 255, 100));
            } else if (timeDiff <= this.okWindow) {
                score += 50;
                combo++;
                createHitEffect(this.x, this.y, "OK", color(100, 100, 255));
            } else {
                return false;
            }
            
            this.hit = true;
            updateUI();
            return true;
        }
        return false;
    }
}

// Particle class for visual effects when hitting circles
class Particle {
    constructor(x, y, vx, vy, col) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.alpha = 255;
        this.col = col;
        this.size = random(3, 8);
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2;
        this.alpha -= 5;
    }
    
    draw() {
        noStroke();
        fill(red(this.col), green(this.col), blue(this.col), this.alpha);
        circle(this.x, this.y, this.size);
    }
    
    isDead() {
        return this.alpha <= 0;
    }
}

// Hit effect class - shows text feedback when hitting circles (PERFECT, GOOD, OK)
class HitEffect {
    constructor(x, y, text, col) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.col = col;
        this.alpha = 255;
        this.scale = 1;
    }
    
    update() {
        this.scale += 0.02;
        this.alpha -= 8;
    }
    
    draw() {
        push();
        translate(this.x, this.y);
        scale(this.scale);
        fill(red(this.col), green(this.col), blue(this.col), this.alpha);
        textAlign(CENTER, CENTER);
        textSize(24);
        text(this.text, 0, 0);
        pop();
    }
    
    isDead() {
        return this.alpha <= 0;
    }
}

// Arrays for game objects and effects
let hitEffects = []; // Visual effects when hitting circles
let sliders = []; // Slider objects (hold and drag notes)
let activeSlider = null; // Currently active slider being dragged

// Slider class - represents a hold-and-drag note that follows a path
class Slider {
    constructor(startX, startY, points, startTime, duration, size = 80) {
        this.points = points; // Array of {x, y} points defining the slider path
        this.startTime = startTime; // When the slider starts
        this.endTime = startTime + duration; // When the slider ends
        this.duration = duration; // How long to complete the slider
        this.size = size; // Size of the slider circle
        this.approachCircleSize = size * 3; // Approach circle animation size
        this.active = false; // Whether player is currently dragging this slider
        this.completed = false; // Whether slider was successfully completed
        this.missed = false; // Whether player failed this slider
        this.progress = 0; // How far along the slider path (0-1)
        this.combo = 0; // Combo points earned during this slider
        this.lastCheckpoint = 0; // Last checkpoint reached for scoring
        
        // Calculate total length
        this.totalLength = 0;
        for (let i = 1; i < points.length; i++) {
            this.totalLength += dist(points[i-1].x, points[i-1].y, points[i].x, points[i].y);
        }
    }
    
    update(currentTime, mouseX, mouseY, isPressed) {
        if (this.completed || this.missed) return;
        
        let timeToStart = this.startTime - currentTime;
        let timeProgress = (currentTime - this.startTime) / this.duration;
        
        // Update approach circle
        if (timeToStart > 0 && timeToStart < 1500) {
            this.approachCircleSize = map(timeToStart, 1500, 0, this.size * 3, this.size);
        }
        
        // Check if slider should be active
        if (currentTime >= this.startTime && currentTime <= this.endTime) {
            if (!this.active && isPressed) {
                // Check if mouse is on start circle
                let d = dist(mouseX, mouseY, this.points[0].x, this.points[0].y);
                if (d < this.size / 2) {
                    this.active = true;
                    activeSlider = this;
                }
            }
            
            if (this.active) {
                // Track progress along the slider
                let targetProgress = constrain(timeProgress, 0, 1);
                let currentPoint = this.getPointAtProgress(targetProgress);
                let mouseD = dist(mouseX, mouseY, currentPoint.x, currentPoint.y);
                
                // Check if mouse is following the slider
                if (isPressed && mouseD < this.size) {
                    this.progress = targetProgress;
                    
                    // Award points for checkpoints
                    let checkpoint = Math.floor(targetProgress * 10);
                    if (checkpoint > this.lastCheckpoint) {
                        score += 10;
                        this.combo++;
                        this.lastCheckpoint = checkpoint;
                    }
                } else if (!isPressed) {
                    // Released too early
                    this.active = false;
                    this.missed = true;
                    combo = 0;
                    activeSlider = null;
                }
            }
        }
        
        // Check if completed
        if (currentTime > this.endTime) {
            if (this.active && this.progress > 0.9) {
                this.completed = true;
                score += 100;
                combo += this.combo;
                createHitEffect(this.points[this.points.length-1].x, this.points[this.points.length-1].y, "SLIDE!", color(255, 200, 50));
            } else {
                this.missed = true;
                combo = 0;
            }
            this.active = false;
            if (activeSlider === this) activeSlider = null;
        }
    }
    
    getPointAtProgress(progress) {
        let targetDist = this.totalLength * progress;
        let currentDist = 0;
        
        for (let i = 1; i < this.points.length; i++) {
            let segmentLength = dist(this.points[i-1].x, this.points[i-1].y, this.points[i].x, this.points[i].y);
            
            if (currentDist + segmentLength >= targetDist) {
                let segmentProgress = (targetDist - currentDist) / segmentLength;
                return {
                    x: lerp(this.points[i-1].x, this.points[i].x, segmentProgress),
                    y: lerp(this.points[i-1].y, this.points[i].y, segmentProgress)
                };
            }
            currentDist += segmentLength;
        }
        
        return this.points[this.points.length - 1];
    }
    
    draw(currentTime) {
        if (this.completed || this.missed) return;
        
        let timeToStart = this.startTime - currentTime;
        if (timeToStart < 2000 && currentTime <= this.endTime + 300) {
            push();
            
            // Draw slider path
            strokeWeight(this.size);
            stroke(50, 50, 60, 150);
            noFill();
            beginShape();
            for (let point of this.points) {
                vertex(point.x, point.y);
            }
            endShape();
            
            // Draw slider track (inner line)
            strokeWeight(4);
            stroke(255, 255, 255, 200);
            beginShape();
            for (let point of this.points) {
                vertex(point.x, point.y);
            }
            endShape();
            
            // Draw progress if active
            if (this.active && this.progress > 0) {
                stroke(255, 100, 150, 200);
                strokeWeight(6);
                beginShape();
                let steps = Math.floor(this.progress * 50);
                for (let i = 0; i <= steps; i++) {
                    let p = i / 50;
                    if (p <= this.progress) {
                        let point = this.getPointAtProgress(p);
                        vertex(point.x, point.y);
                    }
                }
                endShape();
            }
            
            // Draw start circle
            let startPoint = this.points[0];
            translate(startPoint.x, startPoint.y);
            
            // Approach circle for start
            if (timeToStart > 0) {
                noFill();
                strokeWeight(5);
                stroke(255, 100, 150, 200);
                circle(0, 0, this.approachCircleSize);
            }
            
            // Start circle
            fill(30, 30, 40);
            stroke(255, 255, 255, 250);
            strokeWeight(4);
            circle(0, 0, this.size);
            
            fill(50, 50, 60);
            noStroke();
            circle(0, 0, this.size * 0.8);
            
            fill(100, 255, 150);
            circle(0, 0, this.size * 0.3);
            
            pop();
            
            // Draw end circle
            let endPoint = this.points[this.points.length - 1];
            push();
            translate(endPoint.x, endPoint.y);
            
            fill(30, 30, 40);
            stroke(255, 255, 255, 250);
            strokeWeight(4);
            circle(0, 0, this.size * 0.8);
            
            fill(255, 100, 100);
            noStroke();
            circle(0, 0, this.size * 0.3);
            
            pop();
            
            // Draw follow circle if active
            if (this.active) {
                let currentPoint = this.getPointAtProgress(this.progress);
                push();
                translate(currentPoint.x, currentPoint.y);
                noFill();
                stroke(255, 255, 100, 200);
                strokeWeight(3);
                circle(0, 0, this.size * 1.2);
                pop();
            }
        }
    }
}

// p5.js setup function - runs once when the page loads
function setup() {
    createCanvas(windowWidth, windowHeight); // Create full window canvas
    
    // Initialize audio analysis
    amplitude = new p5.Amplitude();
    fft = new p5.FFT(0.8, 1024);
    peakDetect = new p5.PeakDetect(20, 20000, 0.35);
    
    // Beat detection for different frequency ranges
    beatDetectLow = new p5.PeakDetect(20, 200, 0.4);    // Bass/kick
    beatDetectMid = new p5.PeakDetect(200, 2000, 0.35); // Snare/vocals
    beatDetectHigh = new p5.PeakDetect(2000, 20000, 0.3); // Hi-hats/cymbals
    
    // File input handling - when user clicks to browse for files
    let fileInput = document.getElementById('fileInput');
    fileInput.addEventListener('change', handleFile);
    
    // Drag and drop handling for the drop zone
    let dropZone = document.getElementById('dropZone');
    
    // Highlight drop zone when dragging over it
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault(); // Allow drop
        dropZone.classList.add('dragover'); // Visual feedback
    });
    
    // Remove highlight when drag leaves
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });
    
    // Handle the actual file drop
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault(); // Prevent default file opening
        dropZone.classList.remove('dragover');
        
        let files = e.dataTransfer.files;
        if (files.length > 0) {
            let file = files[0];
            if (file.type.startsWith('audio/')) { // Check if it's an audio file
                handleFileLoad(file);
            } else {
                showMessage('Please drop an audio file'); // Show error for non-audio files
            }
        }
    });
    
    // Control buttons - play, pause, stop
    document.getElementById('playBtn').addEventListener('click', playSong);
    document.getElementById('pauseBtn').addEventListener('click', pauseSong);
    document.getElementById('stopBtn').addEventListener('click', stopSong);
    
    // Difficulty selector - regenerates beat map when changed
    document.getElementById('difficulty').addEventListener('change', () => {
        if (song && !isPlaying) {
            // Regenerate beatmap with new difficulty settings
            generateHitObjects();
        }
    });
    
    // Mini controls click to expand - allows reopening the control panel
    document.getElementById('miniControls').addEventListener('click', () => {
        toggleControls();
    });
}


// p5.js draw function - runs 60 times per second
function draw() {
    // Dark background with slight trail effect for visual persistence
    background(20, 20, 30, 50); // Semi-transparent background creates trails
    
    if (song) {
        // Get current time in the song
        let currentTime = isPlaying ? song.currentTime() * 1000 : 0;
        
        // Audio visualization
        if (isPlaying) {
            spectrum = fft.analyze();
            drawVisualizer();
            
            // Real-time beat detection for effects
            detectRealtimeBeats();
            
            // Update progress bar
            updateProgressBar();
        }
        
        // Update and draw sliders
        for (let i = sliders.length - 1; i >= 0; i--) {
            sliders[i].update(currentTime, mouseX, mouseY, mouseIsPressed);
            sliders[i].draw(currentTime);
            
            // Remove old sliders
            if (isPlaying && (sliders[i].completed || sliders[i].missed) && currentTime - sliders[i].endTime > 500) {
                sliders.splice(i, 1);
            }
        }
        
        // Update and draw hit objects (even when paused for debugging)
        for (let i = hitObjects.length - 1; i >= 0; i--) {
            hitObjects[i].update(currentTime);
            hitObjects[i].draw(currentTime);
            
            // Remove old objects only when playing
            if (isPlaying && (hitObjects[i].missed || (hitObjects[i].hit && currentTime - hitObjects[i].time > 500))) {
                hitObjects.splice(i, 1);
            }
        }
        
        // Debug info
        push();
        fill(255);
        textAlign(LEFT, TOP);
        text(`Hit Objects: ${hitObjects.length} | Sliders: ${sliders.length}`, 10, height - 30);
        text(`Current Time: ${Math.floor(currentTime)}ms`, 10, height - 50);
        pop();
    }
    
    // Update and draw particles
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].isDead()) {
            particles.splice(i, 1);
        }
    }
    
    // Update and draw hit effects
    for (let i = hitEffects.length - 1; i >= 0; i--) {
        hitEffects[i].update();
        hitEffects[i].draw();
        if (hitEffects[i].isDead()) {
            hitEffects.splice(i, 1);
        }
    }
    
    // Draw cursor
    drawCursor();
}

// Draw the circular audio visualizer in the center of the screen
function drawVisualizer() {
    push(); // Save drawing state
    translate(width / 2, height / 2); // Move to center of screen
    noFill(); // Don't fill shapes
    
    // Draw complete spectrum circle with smooth interpolation
    stroke(255, 50, 150, 150);
    strokeWeight(3);
    beginShape();
    
    // Number of points around the circle
    let points = 128;
    let spectrumSegments = spectrum.length;
    
    for (let i = 0; i <= points; i++) {
        let angle = map(i, 0, points, 0, TWO_PI);
        
        // Map angle to spectrum index
        let specIndex = map(i, 0, points, 0, spectrumSegments / 4);
        let index = floor(specIndex);
        let nextIndex = (index + 1) % (spectrumSegments / 4);
        let lerpAmount = specIndex - index;
        
        // Get interpolated amplitude
        let amp1 = spectrum[index] || 0;
        let amp2 = spectrum[nextIndex] || 0;
        let amp = lerp(amp1, amp2, lerpAmount);
        
        // Add some smoothing
        if (i > 0) {
            amp = lerp(prevAmp, amp, 0.7);
        }
        
        let r = map(amp, 0, 256, 150, 350);
        let x = r * cos(angle - HALF_PI); // Rotate to start at top
        let y = r * sin(angle - HALF_PI);
        
        vertex(x, y);
        var prevAmp = amp;
    }
    
    endShape(CLOSE);
    
    // Draw inner circle
    stroke(255, 255, 255, 30);
    strokeWeight(2);
    circle(0, 0, 300);
    
    // Draw outer glow circles
    for (let i = 0; i < 3; i++) {
        stroke(255, 50, 150, 20 - i * 5);
        strokeWeight(1);
        circle(0, 0, 320 + i * 15);
    }
    
    // Add rotating accent lines
    push();
    rotate(frameCount * 0.002);
    stroke(255, 100, 200, 30);
    strokeWeight(1);
    for (let i = 0; i < 6; i++) {
        rotate(TWO_PI / 6);
        line(0, 150, 0, 180);
    }
    pop();
    
    pop();
}

// Draw custom game cursor
function drawCursor() {
    push();
    noFill();
    stroke(255);
    strokeWeight(2);
    circle(mouseX, mouseY, 30); // Outer circle
    
    // Inner dot
    fill(255);
    noStroke();
    circle(mouseX, mouseY, 5);
    pop();
}

// Handle file selection from the file input
function handleFile(event) {
    let file = event.target.files[0]; // Get the selected file
    if (file) {
        handleFileLoad(file); // Process the file
    }
}

// Load and process an audio file
function handleFileLoad(file) {
    // Stop current song if playing to avoid overlap
    if (song && isPlaying) {
        stopSong();
    }
    
    // Update UI
    currentFileName = file.name;
    let dropZone = document.getElementById('dropZone');
    dropZone.classList.add('loading');
    
    // Update drop zone text
    document.querySelector('.drop-text').textContent = 'Loading...';
    document.querySelector('.drop-subtext').textContent = file.name;
    
    // Load new song
    song = loadSound(file, () => {
        console.log('Song loaded successfully');
        songDuration = song.duration() * 1000;
        
        // Enable controls
        document.getElementById('playBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = false;
        document.getElementById('stopBtn').disabled = false;
        
        // Update UI
        dropZone.classList.remove('loading');
        dropZone.classList.add('success');
        document.querySelector('.drop-text').textContent = 'Song loaded!';
        document.querySelector('.drop-icon').textContent = '✅';
        
        // Remove success class after animation
        setTimeout(() => {
            dropZone.classList.remove('success');
            document.querySelector('.drop-icon').textContent = '🎵';
        }, 1000);
        
        // Show waveform container
        document.getElementById('waveformContainer').style.display = 'block';
        
        // Update now playing
        let nowPlaying = document.getElementById('nowPlaying');
        nowPlaying.textContent = `Now playing: ${currentFileName}`;
        nowPlaying.classList.add('active');
        
        // Update mini now playing
        document.getElementById('miniNowPlaying').textContent = currentFileName;
        document.getElementById('miniNowPlaying').title = "Click to change song";
        
        // Generate waveform visualization
        drawWaveform();
        
        // Generate hit objects based on song analysis
        generateHitObjects();
    }, () => {
        // Error loading
        dropZone.classList.remove('loading');
        document.querySelector('.drop-text').textContent = 'Error loading file';
        document.querySelector('.drop-subtext').textContent = 'Please try another file';
        document.querySelector('.drop-icon').textContent = '❌';
    });
}

// Show a temporary message in the drop zone
function showMessage(text) {
    let dropText = document.querySelector('.drop-text');
    let originalText = dropText.textContent; // Save original text
    dropText.textContent = text; // Show message
    setTimeout(() => {
        dropText.textContent = originalText; // Restore after 2 seconds
    }, 2000);
}

// Generate hit objects and sliders based on song analysis
function generateHitObjects() {
    hitObjects = []; // Clear existing circles
    sliders = []; // Clear existing sliders
    beatMap = []; // Clear beat map
    
    // Show analysis progress
    document.querySelector('.drop-text').textContent = 'Analyzing beats...';
    document.querySelector('.drop-subtext').textContent = '0%';
    isAnalyzing = true;
    
    // Analyze the song to detect beats
    analyzeSong();
}

// Analyze the song and generate beat patterns
function analyzeSong() {
    // Simple beat generation based on BPM estimation
    // For now, let's create a simpler rhythm pattern
    beatMap = []; // Reset beat map
    
    // Get difficulty setting
    let difficulty = document.getElementById('difficulty').value;
    let difficultySettings = {
        easy: { bpm: 80, minSpacing: 1200, hitIntervalMin: 3, hitIntervalMax: 6, sizeMultiplier: 1.2 },
        normal: { bpm: 100, minSpacing: 800, hitIntervalMin: 2, hitIntervalMax: 5, sizeMultiplier: 1.0 },
        hard: { bpm: 120, minSpacing: 600, hitIntervalMin: 1, hitIntervalMax: 3, sizeMultiplier: 0.9 },
        expert: { bpm: 140, minSpacing: 400, hitIntervalMin: 1, hitIntervalMax: 2, sizeMultiplier: 0.8 }
    };
    
    let settings = difficultySettings[difficulty];
    let beatIntervalMs = (60 / settings.bpm) * 1000;
    
    // Generate beats at regular intervals with some variation
    let currentTime = 2000; // Start 2 seconds in
    let beatCount = 0;
    let lastHitTime = 0;
    
    while (currentTime < songDuration - 1000) {
        // Create hit objects based on difficulty
        let hitInterval = Math.floor(random(settings.hitIntervalMin, settings.hitIntervalMax + 1));
        
        if (beatCount % hitInterval === 0) {
            // Ensure minimum spacing between hit objects
            if (currentTime - lastHitTime >= settings.minSpacing) {
                // Add some variation to make it more interesting
                let variation = Math.random() * 0.3 - 0.15; // ±15% variation
                let adjustedTime = currentTime + (beatIntervalMs * variation);
                
                // Vary the strength
                let strength = 1.0;
                
                // Every 4th actual hit is stronger
                if (beatMap.length % 4 === 0) {
                    strength = 1.5;
                }
                
                // Occasionally add emphasis
                if (Math.random() < 0.15) {
                    strength *= 1.3;
                }
                
                beatMap.push({
                    time: adjustedTime,
                    strength: strength,
                    sizeMultiplier: settings.sizeMultiplier
                });
                
                lastHitTime = adjustedTime;
            }
        }
        
        currentTime += beatIntervalMs;
        beatCount++;
    }
    
    // Create hit objects from beats
    createHitObjectsFromBeats();
    
    // Update UI
    document.querySelector('.drop-text').textContent = 'Song loaded!';
    document.querySelector('.drop-subtext').textContent = `${beatMap.length} notes ready (${difficulty})`;
    isAnalyzing = false;
}

function calculateDynamicThreshold(beats) {
    // Calculate average energy
    let totalEnergy = 0;
    beats.forEach(beat => totalEnergy += beat.energy);
    let avgEnergy = totalEnergy / beats.length;
    
    // Calculate variance
    let variance = 0;
    beats.forEach(beat => variance += Math.pow(beat.energy - avgEnergy, 2));
    variance /= beats.length;
    
    // Dynamic threshold based on average + variance
    return avgEnergy + Math.sqrt(variance) * 1.2;
}

function detectBeats(beats, threshold) {
    // Mark beats that exceed threshold
    for (let i = 1; i < beats.length - 1; i++) {
        let currentBeat = beats[i];
        let prevBeat = beats[i - 1];
        let nextBeat = beats[i + 1];
        
        // Peak detection: current beat is higher than neighbors and above threshold
        if (currentBeat.energy > threshold &&
            currentBeat.energy > prevBeat.energy &&
            currentBeat.energy > nextBeat.energy) {
            
            // Check if enough time has passed since last beat (avoid double detection)
            let lastBeatTime = beatMap.length > 0 ? beatMap[beatMap.length - 1].time : -200;
            if (currentBeat.time - lastBeatTime > 150) { // Minimum 150ms between beats
                beatMap.push({
                    time: currentBeat.time,
                    strength: currentBeat.energy / threshold
                });
            }
        }
    }
}

// Convert beat map data into playable hit objects and sliders
function createHitObjectsFromBeats() {
    // Create hit objects for beats
    hitObjects = []; // Clear existing objects
    sliders = []; // Clear existing sliders
    let margin = 150; // Keep objects away from screen edges
    
    // Define safe zones to avoid UI elements
    let topSafeZone = 150; // Avoid score/combo area
    let bottomSafeZone = 120; // Avoid controls area when minimized
    
    beatMap.forEach((beat, index) => {
        // Every 4th beat could be a slider (25% chance)
        let isSlider = index % 4 === 0 && Math.random() < 0.25 && index < beatMap.length - 1;
        // Create a pattern that moves around the screen
        let patternType = Math.floor(index / 8) % 4; // Change pattern every 8 beats
        let x, y;
        
        switch(patternType) {
            case 0: // Circular pattern
                let angle = (index * 0.4) % (TWO_PI);
                let radius = map(beat.strength, 1, 2, 150, 250);
                x = width / 2 + cos(angle) * radius;
                y = height / 2 + sin(angle) * radius;
                break;
                
            case 1: // Horizontal wave
                x = map((index % 8), 0, 7, margin, width - margin);
                y = height / 2 + sin(index * 0.3) * 100;
                y = constrain(y, topSafeZone, height - bottomSafeZone);
                break;
                
            case 2: // Diagonal pattern
                let diagPos = (index % 6) / 5;
                x = lerp(margin, width - margin, diagPos);
                y = lerp(margin, height - margin, diagPos);
                if (Math.floor(index / 6) % 2 === 1) {
                    y = height - y; // Reverse every other diagonal
                }
                break;
                
            case 3: // Random but balanced
                let sector = index % 4;
                let sectorX = (sector % 2) * (width / 2) + width / 4;
                let sectorY = Math.floor(sector / 2) * (height / 2) + height / 4;
                x = sectorX + random(-100, 100);
                y = sectorY + random(-100, 100);
                break;
        }
        
        // Ensure within bounds and avoid UI areas
        x = constrain(x, margin, width - margin);
        y = constrain(y, topSafeZone, height - bottomSafeZone);
        
        // Create hit object with size based on beat strength and difficulty
        let baseSize = map(beat.strength, 1, 2, 70, 90);
        let size = baseSize * (beat.sizeMultiplier || 1.0);
        
        if (isSlider && index < beatMap.length - 2) {
            // Create a slider
            let sliderPoints = [{x: x, y: y}];
            let sliderType = Math.floor(Math.random() * 3);
            
            switch(sliderType) {
                case 0: // Straight line
                    let endX = constrain(x + random(-200, 200), margin, width - margin);
                    let endY = constrain(y + random(-200, 200), topSafeZone, height - bottomSafeZone);
                    sliderPoints.push({x: endX, y: endY});
                    break;
                    
                case 1: // Curve (3 points)
                    let midX = constrain(x + random(-150, 150), margin, width - margin);
                    let midY = constrain(y + random(-150, 150), topSafeZone, height - bottomSafeZone);
                    let endX2 = constrain(midX + random(-150, 150), margin, width - margin);
                    let endY2 = constrain(midY + random(-150, 150), topSafeZone, height - bottomSafeZone);
                    sliderPoints.push({x: midX, y: midY});
                    sliderPoints.push({x: endX2, y: endY2});
                    break;
                    
                case 2: // Circle arc
                    let radius = random(80, 150);
                    let startAngle = random(TWO_PI);
                    for (let i = 1; i <= 5; i++) {
                        let angle = startAngle + (i * PI / 5);
                        let px = constrain(x + cos(angle) * radius, margin, width - margin);
                        let py = constrain(y + sin(angle) * radius, topSafeZone, height - bottomSafeZone);
                        sliderPoints.push({x: px, y: py});
                    }
                    break;
            }
            
            // Duration based on difficulty
            let duration = map(size, 70, 90, 1000, 600); // Longer sliders for easier difficulty
            sliders.push(new Slider(x, y, sliderPoints, beat.time, duration, size));
        } else {
            // Create regular hit object
            hitObjects.push(new HitObject(x, y, beat.time, size));
        }
    });
    
    console.log(`Created ${hitObjects.length} hit objects and ${sliders.length} sliders`);
}

// Start playing the loaded song
function playSong() {
    if (song && !isPlaying) {
        song.play();
        isPlaying = true;
        gameStartTime = millis(); // Record when we started playing
        
        // Auto-minimize controls when playing
        document.getElementById('controls').classList.add('minimized');
    }
}

// Pause the currently playing song
function pauseSong() {
    if (song && isPlaying) {
        song.pause();
        isPlaying = false;
    }
}

// Stop the song and completely unload it
function stopSong() {
    if (song) {
        song.stop();
        song = null; // Completely unload the song
        isPlaying = false;
        score = 0;
        combo = 0;
        songDuration = 0;
        currentFileName = "";
        gameStartTime = 0;
        
        // Clear all game objects
        hitObjects = [];
        sliders = [];
        particles = [];
        hitEffects = [];
        activeSlider = null;
        beatMap = [];
        
        // Disable controls
        document.getElementById('playBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = true;
        document.getElementById('stopBtn').disabled = true;
        
        // Reset UI to initial state
        let dropZone = document.getElementById('dropZone');
        document.querySelector('.drop-text').textContent = 'Drop your music file here';
        document.querySelector('.drop-subtext').textContent = 'or click to browse';
        document.querySelector('.drop-icon').textContent = '🎵';
        dropZone.classList.remove('success', 'loading');
        
        // Hide waveform and now playing
        document.getElementById('waveformContainer').style.display = 'none';
        let nowPlaying = document.getElementById('nowPlaying');
        nowPlaying.classList.remove('active');
        document.getElementById('miniNowPlaying').textContent = 'Click here or press M to load a new song';
        
        // Expand controls
        document.getElementById('controls').classList.remove('minimized');
        
        updateUI();
        updateProgressBar();
        
        console.log('Song completely unloaded');
    }
}

// Handle mouse clicks - check if player hit any circles
function mousePressed() {
    if (isPlaying && song) {
        let currentTime = song.currentTime() * 1000; // Get current time in milliseconds
        
        // Check hit objects
        for (let obj of hitObjects) {
            if (obj.checkHit(mouseX, mouseY, currentTime)) {
                // Create particle effect
                for (let i = 0; i < 20; i++) {
                    let angle = random(TWO_PI);
                    let speed = random(2, 5);
                    let vx = cos(angle) * speed;
                    let vy = sin(angle) * speed;
                    particles.push(new Particle(obj.x, obj.y, vx, vy, color(255, random(100, 255), random(100, 255))));
                }
                break;
            }
        }
    }
}

// Create a visual effect when hitting a circle
function createHitEffect(x, y, text, col) {
    hitEffects.push(new HitEffect(x, y, text, col)); // Add to effects array
}

// Update the score and combo display
function updateUI() {
    document.getElementById('score').textContent = `Score: ${score}`;
    document.getElementById('combo').textContent = `Combo: ${combo}x`;
}

// Handle window resize events
function windowResized() {
    resizeCanvas(windowWidth, windowHeight); // Adjust canvas to new window size
}

// Toggle the control panel between expanded and minimized states
function toggleControls() {
    let controls = document.getElementById('controls');
    controls.classList.toggle('minimized'); // Add/remove minimized class
}

// Handle keyboard input
function keyPressed() {
    // Press 'M' to toggle menu visibility
    if (key === 'm' || key === 'M') {
        toggleControls();
    }
    
    // Press Space to play/pause
    if (key === ' ') {
        if (song) {
            if (isPlaying) {
                pauseSong();
            } else {
                playSong();
            }
        }
        return false; // Prevent default space behavior
    }
}

// Update the song progress bar
function updateProgressBar() {
    if (song && songDuration > 0) {
        let progress = (song.currentTime() / song.duration()) * 100; // Calculate percentage
        document.getElementById('progressBar').style.width = progress + '%';
    }
}

// Draw a simple waveform visualization in the control panel
function drawWaveform() {
    let canvas = document.getElementById('waveform');
    let ctx = canvas.getContext('2d');
    let container = document.getElementById('waveformContainer');
    
    // Set canvas size
    canvas.width = container.offsetWidth;
    canvas.height = container.offsetHeight;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Generate simple waveform visualization
    ctx.strokeStyle = 'rgba(255, 100, 150, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    // Draw a simple sine wave pattern (placeholder for actual waveform)
    for (let x = 0; x < canvas.width; x++) {
        let y = canvas.height / 2 + Math.sin(x * 0.02) * 20 * Math.random();
        if (x === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    }
    
    ctx.stroke();
    
    // Draw center line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
}

// Detect beats in real-time for visual effects
function detectRealtimeBeats() {
    // Update beat detectors with current spectrum data
    beatDetectLow.update(fft); // Bass frequencies
    beatDetectMid.update(fft); // Mid frequencies
    beatDetectHigh.update(fft); // High frequencies
    
    // Check for beats in different frequency ranges
    if (beatDetectLow.isDetected) {
        // Bass/kick detected - create visual effect
        createBeatEffect('low');
    }
    
    if (beatDetectMid.isDetected) {
        // Snare/mid detected
        createBeatEffect('mid');
    }
    
    if (beatDetectHigh.isDetected) {
        // Hi-hat/high detected
        createBeatEffect('high');
    }
}

// Create particle effects when beats are detected
function createBeatEffect(type) {
    // Create visual effects based on beat type (low/mid/high)
    let currentTime = millis();
    if (currentTime - lastBeatTime > 50) { // Prevent too many effects (throttle to 50ms)
        lastBeatTime = currentTime;
        
        // Create particles at random positions
        for (let i = 0; i < 5; i++) {
            let x = random(width);
            let y = random(height);
            let angle = random(TWO_PI);
            let speed = random(2, 5);
            let vx = cos(angle) * speed;
            let vy = sin(angle) * speed;
            
            let col;
            if (type === 'low') {
                col = color(255, 100, 100); // Red for bass
            } else if (type === 'mid') {
                col = color(100, 255, 100); // Green for mids
            } else {
                col = color(100, 100, 255); // Blue for highs
            }
            
            particles.push(new Particle(x, y, vx, vy, col));
        }
    }
}