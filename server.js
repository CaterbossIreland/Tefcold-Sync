const express = require('express');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const imagesDir = path.join(__dirname, 'public', 'images');

app.get('/', (_req, res) => {
  res.type('text/plain').send('Image host is running');
});

app.use(
  '/images',
  express.static(imagesDir, {
    fallthrough: false,
    maxAge: '1h',
    index: false,
  }),
);

app.use((err, _req, res, _next) => {
  if (err) {
    res.status(err.status || 500).type('text/plain').send('File not found');
    return;
  }

  res.status(500).type('text/plain').send('Server error');
});

app.listen(port, () => {
  console.log(`Image host listening on port ${port}`);
});
