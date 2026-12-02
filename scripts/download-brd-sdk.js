'use strict';
// Downloads the bright-sdk-downloader-rs CLI binary and uses it to fetch the
// BrightSDK DLLs into brd_sdk_dist/. Runs only on Windows; exits silently on
// other platforms so macOS / Linux CI installs are not affected.
const https = require('https');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const {execFileSync} = require('child_process');

if (process.platform !== 'win32')
{
    console.log('download-brd-sdk: skipping (not Windows)');
    process.exit(0);
}

if (!process.env.SDK_API_KEY)
{
    console.error('download-brd-sdk: SDK_API_KEY environment variable is not set.');
    console.error('  Obtain your API key at: ' +
        'https://brightsdk.github.io/bright-sdk-downloader-rs/obtain-api-key.html');
    process.exit(1);
}

const DOWNLOADER_VERSION = '2.0.0';
const BINARY_SHA256 =
    '60202dc247a5467d3ac691cdcc241ebe99704855b59a1e0fc1975e88ff6f56bf';
const BINARY_URL = 'https://github.com/BrightSDK/bright-sdk-downloader-rs' +
    `/releases/download/${DOWNLOADER_VERSION}/bright-sdk-downloader-win-x64.exe`;
const BIN_DIR = path.join(__dirname, '..', '.brd-sdk-tools');
const BIN_PATH = path.join(BIN_DIR, 'bright-sdk-downloader.exe');
const OUT_DIR = path.join(__dirname, '..', 'brd_sdk_dist');

function download(url, dest)
{
    return new Promise((resolve, reject) => {
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        const follow = (u, hops) => {
            if (hops > 5)
                return reject(new Error('too many redirects'));
            https.get(u, {headers: {'User-Agent': 'electron-example-setup'}},
                (res) => {
                    if (res.statusCode >= 300 && res.statusCode < 400 &&
                        res.headers.location)
                    {
                        res.resume();
                        return follow(new URL(res.headers.location, u).href,
                            hops + 1);
                    }
                    if (res.statusCode !== 200)
                    {
                        res.resume();
                        return reject(new Error(
                            `HTTP ${res.statusCode} for ${u}`));
                    }
                    const file = fs.createWriteStream(dest);
                    res.pipe(file);
                    file.on('finish', () => file.close(resolve));
                    file.on('error', reject);
                    res.on('error', reject);
                }).on('error', reject);
        };
        follow(url, 0);
    });
}

const sha256_ok = file =>
    crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
        == BINARY_SHA256;

(async () => {
    if (fs.existsSync(BIN_PATH) && !sha256_ok(BIN_PATH))
    {
        console.log('download-brd-sdk: cached binary has a wrong SHA-256, removing');
        fs.rmSync(BIN_PATH);
    }
    if (!fs.existsSync(BIN_PATH))
    {
        console.log('download-brd-sdk: downloading bright-sdk-downloader...');
        await download(BINARY_URL, BIN_PATH);
        if (!sha256_ok(BIN_PATH))
        {
            fs.rmSync(BIN_PATH);
            throw new Error('SHA-256 mismatch for downloaded bright-sdk-downloader');
        }
        fs.chmodSync(BIN_PATH, 0o755);
        console.log('download-brd-sdk: binary saved to', BIN_PATH);
    }
    else
        console.log('download-brd-sdk: binary already present, skipping download');

    console.log('download-brd-sdk: fetching BrightSDK DLLs into', OUT_DIR);
    fs.mkdirSync(OUT_DIR, {recursive: true});
    execFileSync(BIN_PATH, ['fetch', '-p', 'win', '-o', OUT_DIR], {
        stdio: 'inherit',
        env: {...process.env},
    });
    console.log('download-brd-sdk: done');
})().catch(err => {
    console.error('download-brd-sdk: error:', err.message);
    process.exit(1);
});
