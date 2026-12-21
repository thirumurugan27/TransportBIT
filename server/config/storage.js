const path = require('path');
const fs = require('fs');

const STORAGE_ROOT = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.join(__dirname, '..');

const UPLOADS_DIR = path.join(STORAGE_ROOT, 'uploads');
const DOCUMENTS_DIR = path.join(STORAGE_ROOT, 'Documents');
const FUEL_INDENTS_DIR = path.join(DOCUMENTS_DIR, 'FuelIndents');
const PURCHASE_DOCS_DIR = path.join(DOCUMENTS_DIR, 'Purchase');
const VEHICLES_DOCS_DIR = path.join(DOCUMENTS_DIR, 'Vehicles');

function ensureStorageDirs() {
  [
    UPLOADS_DIR,
    path.join(UPLOADS_DIR, 'fuel'),
    path.join(UPLOADS_DIR, 'invoices'),
    path.join(UPLOADS_DIR, 'profiles'),
    DOCUMENTS_DIR,
    FUEL_INDENTS_DIR,
    PURCHASE_DOCS_DIR,
    VEHICLES_DOCS_DIR
  ].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

module.exports = {
  STORAGE_ROOT,
  UPLOADS_DIR,
  DOCUMENTS_DIR,
  FUEL_INDENTS_DIR,
  PURCHASE_DOCS_DIR,
  VEHICLES_DOCS_DIR,
  ensureStorageDirs
};
