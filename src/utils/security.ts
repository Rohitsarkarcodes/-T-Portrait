const ALLOWED_RASTER_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const MAX_IMAGE_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

/**
 * Verifies magic bytes of uploaded image files so disguised HTML/SVG/scripts are blocked.
 */
function matchesRasterSignature(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    mime === 'image/png' &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return true;
  }

  // JPEG: FF D8 FF
  if (
    mime === 'image/jpeg' &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return true;
  }

  // GIF: GIF87a / GIF89a
  if (
    mime === 'image/gif' &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return true;
  }

  // WebP: RIFF....WEBP
  if (
    mime === 'image/webp' &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }

  // AVIF: ....ftyp(avif|avis)
  if (
    mime === 'image/avif' &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    return brand === 'avif' || brand === 'avis';
  }

  return false;
}

export async function validateRasterImageFile(
  file: File
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!ALLOWED_RASTER_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      reason: 'Unsupported file type. Please upload a PNG, JPG, WebP, GIF, or AVIF image.',
    };
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      ok: false,
      reason: 'Image must be between 1 byte and 20 MB.',
    };
  }

  try {
    const headerBuffer = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(headerBuffer);
    if (!matchesRasterSignature(bytes, file.type)) {
      return {
        ok: false,
        reason: 'File contents do not match a valid raster image format.',
      };
    }
  } catch {
    return {
      ok: false,
      reason: 'Unable to verify image file contents.',
    };
  }

  return { ok: true };
}

/**
 * Strips non-printable control chars and bidirectional text spoofing overrides.
 */
export function sanitizePatternInput(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '');
}

/**
 * Restricts image source URLs to safe local relative paths and validated blob URLs.
 */
export function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('blob:')) return true;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  return false;
}
