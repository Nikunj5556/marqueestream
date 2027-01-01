# Marquee

Private streaming site for the Movies/ prefix in your marqueein bucket. The project includes AWS credentials in private.cjs. Keep this folder and archive private. Do not upload the project to a public repository, send it to others or expose the project directory through a static server.

## Start on Windows

Install Node.js 22 or newer. Extract the entire ZIP and double-click Start-Windows.bat. Keep the command window open. Visit http://127.0.0.1:3000 and refresh if the browser opened before Node started. Close the window to stop.

On other systems run `node api/index.js` from this directory. No package installation is required. Opening the HTML file directly will not run the server.

## Phone or private hosting

For your phone on the same trusted home Wi-Fi, open PowerShell inside the extracted folder and run the following with your own private password.

    $env:MARQUEE_PASSWORD = "replace-with-your-own-long-random-password"
    node api/index.js

Open http://YOUR-PC-LAN-IP:3000 in your phone browser. Use the IPv4 address shown by ipconfig on your PC. Sign in as **marquee** with your chosen password. Use this HTTP mode only on trusted networks. For remote access use HTTPS and a private host. The included Vercel configuration is optional and untested. Set MARQUEE_PASSWORD in the deployment environment, use a private project, and ensure the server-only private.cjs is included in the function build. The file is intentionally excluded from Git. Only public/ contains static web assets. No deployment is required for local viewing.

## Library

- Upload a movie directly under Movies/. Every first-level subfolder with videos becomes a series. Nested season folders are supported. Click the refresh icon after changes.
- Use S02E05, 2x05, Season 2/Episode_5 or similar. Unmarked episodes default to season 1 and get unused numbers in natural filename order. If the result is ambiguous, rename the file to S01E01.mp4. Top-level episodes stay individual movies.
- Open /Movies/scam_1992 or /Movies/Mamla-legal-hai. Share the URL from a title page with someone who already has access. Unknown titles return 404.
- Covers for the initial 20 titles are included. For new titles, add a matching image such as Movies/Example.jpg for Movies/Example.mp4 or Movies/Show/cover.webp for a series. JPG, PNG and WebP are supported. These images take priority over bundled stills. Without art a color background is used.
- Search includes filenames. My List and watch history are local to this browser and origin. Click N to change automatic episode playback.
- Space or K toggles playback, arrows skip 10 seconds, M mutes, F switches fullscreen, N advances to the next episode and Escape closes playback. CC imports a local SRT or WebVTT file for the current video.
- Playback uses six-hour signed URLs directly from S3. Retry refreshes the link. Standard S3 traffic charges may apply. No transcoding is performed. For incompatible files use a browser-compatible MP4 with H.264 video and AAC audio. A file extension alone cannot guarantee support.
- Run node test.cjs to check the parser and lookup logic. The application only lists and reads files. No bucket settings or objects are changed.
