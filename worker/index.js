// Serves case videos in byte ranges. Cloudflare's static assets ignore the
// Range header and always send the whole file, but Safari needs ranges to play
// video. Runs only for the paths in assets.run_worker_first (wrangler.jsonc);
// everything else is served without it.

/** Parses a single "bytes=" range. null = not a range we handle, send it all. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const last = size - 1;
  // "bytes=-500" asks for the last 500 bytes.
  if (!match[1]) return { start: Math.max(0, size - Number(match[2])), end: last };
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : last;
  if (match[2] && end < start) return null;
  return { start, end: Math.min(end, last) };
}

const worker = {
  async fetch(request, env) {
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 200) return asset;

    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");

    const rangeHeader = request.headers.get("Range");
    const ifRange = request.headers.get("If-Range");
    // If-Range with another ETag: the file changed, so the old parts are useless.
    const stale = ifRange !== null && ifRange !== asset.headers.get("ETag");
    if (request.method !== "GET" || !rangeHeader || stale) {
      return new Response(asset.body, { headers });
    }

    // The binding does not report the file size, so read the whole file.
    // Safe for memory: Cloudflare caps a static asset at 25 MiB.
    const file = await asset.arrayBuffer();
    const size = file.byteLength;
    const range = parseRange(rangeHeader, size);
    if (!range) return new Response(file, { headers });

    if (range.start >= size) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }

    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
    const part = new Uint8Array(file, range.start, range.end - range.start + 1);
    return new Response(part, { status: 206, headers });
  },
};

export default worker;
