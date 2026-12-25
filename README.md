# Box Set

Layer four album covers and a snowy Christmas scene over your webcam feed. Frame part of the picture with your index fingers, then pinch to place a box. The box stays where you put it while the video inside keeps moving.

**[Launch Box Set](https://ramahabir.github.io/box-set/)** · [Download the offline app](https://github.com/Ramahabir/box-set/releases/download/v1.2.1/Box-Set.html) · [Get the source ZIP](https://github.com/Ramahabir/box-set/releases/download/v1.2.1/Box-Set-Source.zip) · [Watch the v1.0 effects preview](https://github.com/Ramahabir/box-set/releases/download/v1.0.0/Box-Set-Preview.mp4)

## Try it in a minute

1. [Open Box Set](https://ramahabir.github.io/box-set/) in a recent version of Chrome or Edge. For offline use, download **Box-Set.html** and open it locally.
2. Select **Start camera** and allow camera access. The effects and recording controls appear with your video.
3. Drag diagonally across the picture to add a box, or select a preset to apply a particular look. The five most recent boxes stay visible. Where they overlap, the newest box wins.
4. Select **Play sequence** to try all five effects in about 14 seconds. **Stop camera** returns you to the opening screen.

To use a local photo or video with your camera off, drag it onto the page. Select **Close media** when you're done.

**Christmas** comes after Justin Bieber. To place it directly, select **Christmas** or press **5** or **C**. Snow and the face-tracked Santa hat appear only inside the box. Leave room above your head within the rectangle for the whole hat.

## Use your hands

With the camera running, raise both index fingers to mark opposite corners of the green rectangle. Pinch your thumb and index finger together on either hand, or hold the rectangle steady for about 0.8 seconds. Move or resize the rectangle before placing another cover.

For a timed performance, press **P** and move your face to meet each box. The sequence uses preset positions. Drag on the picture to take over manually.

| Key | Preset | Effect | Where to move on screen |
| --- | --- | --- | --- |
| **1** | Silk Sonic | Sepia print, double border and vintage lettering | Center at 1.38 s |
| **2** | Steve Lacy | Red portrait, blue backdrop and face-tracked horned glasses | Right at 4.92 s |
| **3** | Daniel Caesar | Grainy blue exposure with bright cyan highlights | Left at 8.20 s |
| **4** | Justin Bieber | Red portrait with hand-drawn *Changes* lettering | Right at 11.59 s |
| **5** | Christmas | Falling snow and a Santa hat that follows one face | Center at 13.10 s |

Keep both fingertips in view and use soft light from the front. On slower devices, the guide may trail fast movements. Hold your pose briefly, press **Space** to place the current box, or draw it with the mouse.

## Record a take

Press **V**, then **P** to record the timed sequence. Press **V** again to save. The 1280 × 720 video includes the effects, the green guide when visible, and any music playing in Box Set. The toolbar stays out of the recording. Most supported browsers save WebM.

Imported videos loop silently and crop to fill the 16∶9 frame. Use the music note to load a local audio file, or press **M** to toggle the soundtrack. Press **S** to save a PNG.

| Key | Action |
| --- | --- |
| **Space** | Place the next box |
| **C** | Place a Christmas box |
| **Z** / **R** | Undo the last box / clear all boxes |
| **P** / **M** | Play or stop the sequence / toggle music |
| **S** / **V** | Save a still / start or stop recording |
| **F** | Toggle full screen |

## Run from source

If your browser restricts camera access when opening an HTML file directly, run the local server with Python 3.10 or newer. It uses the Python standard library and listens only on your computer.

```sh
git clone https://github.com/Ramahabir/box-set.git
cd box-set
python serve.py
```

The first run builds **Box Set.html** and opens it in your browser. Press **Ctrl+C** in the terminal to stop the server. After editing the source, rebuild with `python build.py` and restart the server. Run `node unit.cjs` to check cue timing, gestures and motion tracking. Run `node test-startup.cjs "Box Set.html"` to check the opening screen and embedded assets.

### How it works

- [Gestures and timing](app/gestures.js) turn two fingertip positions into a rectangle and estimate motion between detections.
- [Tracking](app/tracking.js) runs MediaPipe hand, face and foreground models in separate browser workers.
- [Rendering](app/render.js) combines WebGL 2 color effects with [canvas lettering and face overlays](app/print.js). A simpler canvas renderer is available when WebGL 2 is unavailable.
- The [Christmas filter](app/christmas.js) uses face landmarks to place the hat and the foreground mask to hide distant snow behind you.
- [Playback and capture](app/main.js) handle media input, keyboard controls, sequencing and recording.

## Privacy and credits

Camera access starts only when you request it. Box Set processes frames and local files in your browser and never requests your microphone. Select **Stop camera** to release the webcam.

Inspired by [Will’s TouchDesigner performance](https://www.tiktok.com/@3.27wx/video/7721792636167671071). Box Set includes custom artwork and an instrumental called *Velvet Hours*.

See [MediaPipe model credits](hands/mediapipe/ATTRIBUTION.txt), [Apache 2.0](hands/mediapipe/LICENSE), [third-party notices](hands/mediapipe/NOTICE) and the [DM Serif Display font license](fonts/OFL.txt).
