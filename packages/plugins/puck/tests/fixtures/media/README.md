# Media acceptance fixtures

These synthetic assets are test inputs, with no external licensing dependency:

- `puck-media-landscape.png`: FFmpeg test pattern, 640×360.
- `puck-media-video.mp4`: three-second FFmpeg test pattern, 320×180, 24 fps, H.264/YUV420p.
- `puck-media-audio.wav`: three-second 440 Hz sine wave, 22050 Hz PCM.
- `puck-media-guide.pdf`: blank one-page PDF.

The browser test uploads them through EmDash and verifies anonymous image loading, video/audio playback and PDF download. `PUCK_MEDIA_FIXTURES` optionally selects an alternate directory containing the same filenames and dimensions.
