import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  decodeCode128FromRgba,
  decodeCode128FromScanline,
  encodeCode128B,
  extractScanCandidates,
} from './code128';

function renderModulesToLuma(modules: string, scale = 2): Uint8Array {
  const out = new Uint8Array(modules.length * scale);
  for (let i = 0; i < modules.length; i++) {
    const val = modules[i] === '1' ? 10 : 250;
    for (let s = 0; s < scale; s++) {
      out[i * scale + s] = val;
    }
  }
  return out;
}

describe('Real Code-128B Barcode Encoder & Offline Scanner Decoder', () => {
  const testIds = [
    'TAF-GT-000001',
    'TAF-CT-000042',
    'TAF-DK-001234',
    'BC-1797654321-A9',
    'INV-FEED-2026',
  ];

  it('round-trips every Animal & Inventory ID at 1x, 2x, 3x scale and reversed (upside-down)', () => {
    for (const id of testIds) {
      const encoded = encodeCode128B(id, 10);
      assert.equal(encoded.text, id);
      assert.equal(encoded.values[0], 104); // Start-B
      assert.equal(encoded.values[encoded.values.length - 1], 106); // Stop

      for (const scale of [1, 2, 3]) {
        const luma = renderModulesToLuma(encoded.modules, scale);
        assert.equal(decodeCode128FromScanline(luma), id, `failed forward decode for ${id} at ${scale}x`);

        const reversed = Uint8Array.from(luma).reverse();
        assert.equal(decodeCode128FromScanline(reversed), id, `failed reversed decode for ${id} at ${scale}x`);
      }
    }
  });

  it('decodes Code-128B directly from a synthetic RGBA image buffer (including transparent background)', () => {
    const id = 'TAF-GT-000001';
    const encoded = encodeCode128B(id, 10);
    const scale = 2;
    const width = encoded.modules.length * scale;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const modIdx = Math.floor(x / scale);
        const isBar = encoded.modules[modIdx] === '1';
        const i = (y * width + x) * 4;
        if (isBar) {
          rgba[i] = 0;
          rgba[i + 1] = 0;
          rgba[i + 2] = 0;
          rgba[i + 3] = 255;
        } else {
          // Transparent pixel (must blend to white!)
          rgba[i] = 0;
          rgba[i + 1] = 0;
          rgba[i + 2] = 0;
          rgba[i + 3] = 0;
        }
      }
    }

    assert.equal(decodeCode128FromRgba(rgba, width, height), id);
  });

  it('produces identical barcode modules regardless of edits (depends solely on permanent ID)', () => {
    const before = encodeCode128B('TAF-GT-000001');
    const after = encodeCode128B('TAF-GT-000001');
    assert.equal(before.modules, after.modules);
    assert.equal(before.checksum, after.checksum);
  });

  it('extracts ID candidates from plain ID, URL, JSON payload, and embedded text', () => {
    assert.ok(extractScanCandidates('TAF-GT-000001').includes('TAF-GT-000001'));
    assert.ok(
      extractScanCandidates('https://example.com/?animal=TAF-GT-000009&tab=info').includes(
        'TAF-GT-000009',
      ),
    );
    assert.ok(
      extractScanCandidates('{"id":"TAF-CT-000012","name":"Lalmon"}').includes('TAF-CT-000012'),
    );
    assert.ok(
      extractScanCandidates('TAG: taf-dk-000005 / Farm A').includes('TAF-DK-000005'),
    );
    assert.ok(extractScanCandidates('BC-998877').includes('BC-998877'));
  });
});
