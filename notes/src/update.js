// Looks on GitHub for a newer MyNotes. Nothing is downloaded unless the user asks, or has turned on automatic updates.
export const RELEASES = 'https://api.github.com/repos/Abhash157/mysync/releases?per_page=100';

// The repository also holds MySync releases; ours are tagged notes-v1.2.3.
const TAG = /^notes-v(\d+\.\d+\.\d+)$/;

const compare = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/** The newest release above `current` as { version, url }, or null when there is none. */
export function newer(releases, current) {
  let best = null;
  for (const r of releases) {
    const version = !r.draft && r.tag_name?.match(TAG)?.[1];
    if (version && compare(version, best?.version || current) > 0) {
      const asset = (r.assets || []).find((a) => a.name === `MyNotes-Setup-${version}.exe`);
      best = { version, url: r.html_url, asset: asset ? { url: asset.browser_download_url, size: asset.size } : null };
    }
  }
  return best;
}

const DOWNLOADS = 'https://github.com/Abhash157/mysync/releases/download/';

/**
 * Downloads the installer for `found` and runs it silently; the caller quits so it can replace the app.
 * Resolves false when the release has no installer we trust (the caller falls back to the download page).
 */
export async function install(found, { net, tmpdir, spawn, fs, path, timeout = 300000 }) {
  const a = found.asset;
  if (!a || !a.url.startsWith(DOWNLOADS)) return false;
  const res = await net.fetch(a.url, { headers: { 'User-Agent': 'MyNotes' }, signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== a.size || buf.length < 1e6 || buf[0] !== 0x4d || buf[1] !== 0x5a) throw new Error('The download was incomplete');
  const dir = fs.mkdtempSync(path.join(tmpdir, 'mynotes-update-'));
  const file = path.join(dir, `MyNotes-Setup-${found.version}.exe`);
  fs.writeFileSync(file, buf);
  spawn(file, ['/S', '--updated'], { detached: true, stdio: 'ignore' }).unref();
  return true;
}
