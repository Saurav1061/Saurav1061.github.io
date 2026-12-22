# saurav1061.github.io

Portfolio site. Plain HTML, CSS and JavaScript, with no build step.

- `index.html`: all the text
- `assets/style.css`: the look
- `assets/main.js`: hero robots, pen replay, 3D viewer, video loading
- `assets/video`: clips, each with a matching `.jpg` poster
- `assets/data/drawing.json`: commanded and measured pen path
- `assets/models`: CAD meshes for the 3D viewer

Preview locally with `python3 -m http.server` and open http://localhost:8000.

To add a clip, put `name.mp4` and `name.jpg` in `assets/video` and add
`<figure class="clip" data-v="name" data-r="1280/720"><figcaption>Caption</figcaption></figure>`.
