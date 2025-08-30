# Osu Rhythm Game

A web-based rhythm game inspired by osu! that lets you play along to your own music files.

## How to Run

1. Start the local server:
   ```bash
   python3 server.py
   ```

2. Open your browser and go to `http://localhost:8000`

## How to Play

1. **Load Music**: Drag and drop an audio file (MP3, WAV, OGG, M4A) onto the drop zone or click to browse
2. **Select Difficulty**: Choose from Easy, Normal, Hard, or Expert
3. **Start Playing**: Click the Play button (▶) to begin
4. **Hit Circles**: Click on circles when they align with the approach circle
5. **Complete Sliders**: Click and drag along the slider paths

## Controls

- **Play Button (▶)**: Start the song and game
- **Pause Button (⏸)**: Pause the game (can resume)
- **Stop Button (⏹)**: Completely unload the song and reset everything
- **Space Bar**: Play/Pause toggle
- **M Key**: Toggle control panel visibility

## Recent Fix

**Stop Button Behavior**: The stop button now completely unloads the song file instead of just pausing. When you press stop:
- Song is completely removed from memory
- All game objects are cleared
- UI resets to initial "drop file" state
- Control buttons are disabled
- You must load a new song file to play again

This prevents the issue where pressing play after stop would not spawn new circles.

## Features

- **Real-time Beat Detection**: Circles spawn based on song analysis
- **Multiple Difficulty Levels**: Adjustable challenge with different BPM and spacing
- **Audio Visualization**: Circular spectrum analyzer in the center
- **Hit Feedback**: Visual feedback for Perfect, Good, and OK hits
- **Combo System**: Score multiplier for consecutive hits
- **Particle Effects**: Visual effects when hitting objects
- **Slider Notes**: Hold and drag sequences for variety
- **Drag & Drop**: Easy file loading interface

## Technical Details

- Built with p5.js and p5.sound
- Client-side audio processing and beat detection
- Responsive canvas that adapts to window size
- Cross-origin headers for proper audio file loading