const fs = require('fs/promises');
const path = require('path');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const IMAGES_DIR = path.join(__dirname, 'public', 'images');
const OUTPUT_FILE = path.join(__dirname, 'sku_image_urls.csv');

function normalizeBaseUrl(rawBaseUrl) {
  if (!rawBaseUrl) {
    throw new Error('BASE_URL is required');
  }

  const url = new URL(rawBaseUrl);
  return url.toString().replace(/\/$/, '');
}

function escapeCsv(value) {
  const stringValue = String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

function detectImageType(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  if (buffer.length >= 6) {
    const gifHeader = buffer.subarray(0, 6).toString('ascii');
    if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
      return 'gif';
    }
  }

  if (buffer.length >= 12 && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }

  return 'unknown';
}

async function main() {
  const baseUrl = normalizeBaseUrl(process.env.BASE_URL);
  const dirEntries = await fs.readdir(IMAGES_DIR, { withFileTypes: true });
  const candidates = dirEntries
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      filename: entry.name,
      extension: path.extname(entry.name).toLowerCase(),
      sku: path.basename(entry.name, path.extname(entry.name)),
      fullPath: path.join(IMAGES_DIR, entry.name),
    }));

  const skippedByExtension = candidates.filter((file) => !IMAGE_EXTENSIONS.has(file.extension));
  const imageCandidates = candidates.filter((file) => IMAGE_EXTENSIONS.has(file.extension));

  const duplicateGroups = new Map();
  for (const file of imageCandidates) {
    const key = file.sku.toUpperCase();
    const current = duplicateGroups.get(key) || [];
    current.push(file);
    duplicateGroups.set(key, current);
  }

  const duplicateSkus = new Set(
    Array.from(duplicateGroups.entries())
      .filter(([, files]) => files.length > 1)
      .map(([skuKey]) => skuKey),
  );

  const invalidBySignature = [];
  const validFiles = [];

  for (const file of imageCandidates) {
    if (duplicateSkus.has(file.sku.toUpperCase())) {
      continue;
    }

    const fileBuffer = await fs.readFile(file.fullPath);
    const detectedType = detectImageType(fileBuffer);
    const expectedType = file.extension === '.jpeg' ? 'jpg' : file.extension.slice(1);

    if (detectedType !== expectedType) {
      invalidBySignature.push({
        filename: file.filename,
        expectedType,
        detectedType,
      });
      continue;
    }

    validFiles.push(file);
  }

  validFiles.sort((a, b) => a.sku.localeCompare(b.sku));

  const rows = ['SKU,image_url'];
  for (const file of validFiles) {
    const imageUrl = `${baseUrl}/images/${encodeURIComponent(file.filename)}`;
    rows.push(`${escapeCsv(file.sku)},${escapeCsv(imageUrl)}`);
  }

  await fs.writeFile(OUTPUT_FILE, `${rows.join('\n')}\n`, 'utf8');

  console.log(`Wrote ${validFiles.length} rows to ${OUTPUT_FILE}`);

  if (skippedByExtension.length > 0) {
    console.log('Skipped non-image extensions:', skippedByExtension.map((file) => file.filename).join(', '));
  }

  if (duplicateSkus.size > 0) {
    const duplicateSummary = Array.from(duplicateGroups.values())
      .filter((files) => files.length > 1)
      .map((files) => `${files[0].sku}: ${files.map((file) => file.filename).join(', ')}`);
    console.log('Excluded duplicate SKUs:', duplicateSummary.join(' | '));
  }

  if (invalidBySignature.length > 0) {
    const invalidSummary = invalidBySignature.map(
      (file) => `${file.filename} (expected ${file.expectedType}, detected ${file.detectedType})`,
    );
    console.log('Skipped invalid image files:', invalidSummary.join(' | '));
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
