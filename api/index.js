const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const { list, sign } = require('../s3.cjs');
const { build, find } = require('../catalog.cjs');
const map = require('../covers/map.json');

let cache, until = 0, pending;

async function catalog(force) {
    if (!force && cache && Date.now() < until) {
        return cache;
    }

    if (!pending) {
        pending = list()
            .then(files => {
                cache = build(files, map);
                until = Date.now() + 120000;
                return cache;
            })
            .finally(() => pending = null);
    }

    return pending;
}

async function handle(req, res) {

    const send = (code, data, type = 'text/plain') => {
        res.writeHead(code, {
            'Content-Type': type
        });
        res.end(data);
    };

    // Security headers

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    res.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob: https://marqueein.s3.ap-south-1.amazonaws.com",
        "media-src 'self' blob: https://marqueein.s3.ap-south-1.amazonaws.com",
        "connect-src 'self' https://marqueein.s3.ap-south-1.amazonaws.com",
        "frame-ancestors 'none'",
        "base-uri 'none'"
    ].join('; '));

    // Password protection

    const pass = process.env.MARQUEE_PASSWORD;

    if (
        !pass &&
        (
            process.env.VERCEL ||
            !/^((localhost|127\.0\.0\.1)(:\d+)?)$/i.test(
                req.headers.host
            )
        )
    ) {
        return send(
            403,
            'Set MARQUEE_PASSWORD to allow remote access.'
        );
    }

    if (
        pass &&
        req.headers.authorization !==
        'Basic ' + Buffer.from('marquee:' + pass).toString('base64')
    ) {
        res.setHeader(
            'WWW-Authenticate',
            'Basic realm="Marquee"'
        );

        return send(401, 'Sign in to Marquee');
    }

    // Allow GET and HEAD requests

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        return send(405, 'GET only');
    }

    const u = new URL(req.url, 'http://localhost');
    const p = u.pathname;

    function file(name, mime, status = 200) {
        send(
            status,
            fs.readFileSync(path.join(__dirname, '..', name)),
            mime
        );
    }

    try {

        // Serve cover images

        if (
            /^\/covers\/\d+\.webp$/.test(p) &&
            fs.existsSync(path.join(__dirname, '..', p))
        ) {
            return file(p, 'image/webp');
        }

        // Raw S3 object listing for the new HTML

        if (p === '/api/objects') {

            const prefix =
                u.searchParams.get('prefix') || 'Movies/';

            if (!['Movies/', 'movies/'].includes(prefix)) {
                return send(400, 'Invalid prefix');
            }

            const files = await list();

            const objects = files.map(f => ({
                Key: f.Key ?? f.key,
                Size: f.Size ?? f.size ?? 0,
                LastModified:
                    f.LastModified ??
                    f.lastModified ??
                    f.modified
            })).filter(f =>
                f.Key && f.Key.startsWith(prefix)
            );

            return send(
                200,
                JSON.stringify({ objects }),
                'application/json'
            );
        }

        // Direct S3 streaming and signed URL generation

        if (
            p === '/api/stream' ||
            p === '/api/signed-url'
        ) {

            const key = u.searchParams.get('key');

            if (!key || !/^(Movies|movies)\//.test(key)) {
                return send(400, 'Invalid object key');
            }

            const files = await list();

            const exists = files.some(
                f => (f.Key ?? f.key) === key
            );

            if (!exists) {
                return send(404, 'Object not found');
            }

            const url = await sign(key, {
                'response-content-disposition':
                    u.searchParams.has('download')
                        ? 'attachment'
                        : 'inline'
            });

            // Return signed URL for VLC

            if (p === '/api/signed-url') {
                return send(
                    200,
                    JSON.stringify({ url }),
                    'application/json'
                );
            }

            // Redirect directly to S3

            res.writeHead(302, {
                Location: url,
                'Cache-Control': 'private, no-store'
            });

            return res.end();
        }

        // Original library endpoint

        if (p === '/api/library') {

            const all = await catalog(
                u.searchParams.has('refresh')
            );

            return send(
                200,
                JSON.stringify(
                    all.map(t => ({
                        ...t,
                        art: t.image ? sign(t.image) : t.art
                    }))
                ),
                'application/json'
            );
        }

        // Original playback endpoint

        if (p === '/api/play') {

            const key = u.searchParams.get('key');

            const exists = (await catalog()).some(
                t => t.items.some(i => i.key === key)
            );

            if (!exists) {
                return send(404, 'Unknown video');
            }

            return send(
                200,
                JSON.stringify({
                    url: sign(key, {
                        'response-content-disposition': 'inline'
                    })
                }),
                'application/json'
            );
        }

        // Static CSS and JavaScript files

        if (p === '/style.css' || p === '/app.js') {
            return file(
                'public' + p,
                p.endsWith('css')
                    ? 'text/css'
                    : 'text/javascript'
            );
        }

        if (p === '/favicon.ico') {
            return send(204, '');
        }

        // Handle direct movie and series routes

        let status = 200;

        if (
            ![
                '/',
                '/index.html',
                '/Movies',
                '/Movies/'
            ].includes(p)
        ) {

            let id = '';

            try {
                id = decodeURIComponent(
                    p.match(/^\/Movies\/([^/]+)\/?$/)?.[1] || ''
                );
            } catch {}

            if (!id || !find(await catalog(), id)) {
                status = 404;
            }
        }

        // Serve the main HTML

        file(
            'public/index.html',
            'text/html; charset=utf-8',
            status
        );

    } catch (e) {

        console.error(
            'Library error:',
            e.name,
            e.message,
            e.code
        );

        send(
            503,
            'Library unavailable. Check S3 access and network, then retry.'
        );
    }
}

// Vercel serverless function

module.exports = handle;

// Local Node.js server

if (require.main === module) {

    const port = Number(process.env.PORT || 3000);

    http.createServer(handle).listen(
        port,
        process.env.MARQUEE_PASSWORD
            ? '0.0.0.0'
            : '127.0.0.1',
        () => console.log(
            'Marquee • http://127.0.0.1:' + port
        )
    );
}
