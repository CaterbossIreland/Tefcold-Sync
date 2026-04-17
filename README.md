# Plytix Image Host

This project hosts SKU-named product images as public static files and generates a `sku_image_urls.csv` file for Plytix imports.

## Structure

```text
.
├── generate_csv.js
├── package.json
├── public
│   └── images
├── README.md
├── render.yaml
├── server.js
└── sku_image_urls.csv
```

## Local Usage

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the image host:

   ```bash
   npm start
   ```

3. Generate the CSV with a live or local base URL:

   ```bash
   BASE_URL=https://your-service.onrender.com node generate_csv.js
   ```

## Endpoints

- `GET /` returns `Image host is running`
- `GET /images/<filename>` serves the image directly

## Notes

- SKU values are taken from filenames without extensions.
- Only valid image files with supported extensions are included in the CSV.
- Duplicate SKU basenames are excluded automatically if encountered.
- Filenames are URL-encoded when building public links.
