(() => {
  'use strict';
  const utf8 = new TextEncoder();

  function qr(text) {
    const { QrCode, QrSegment } = window.CVQMatrix;
    const bytes = utf8.encode(text);
    // ECI 26 explicitly identifies UTF-8 when the payload contains accents.
    const segments = [QrSegment.makeBytes(bytes)];
    if (bytes.length !== text.length) segments.unshift(QrSegment.makeEci(26));
    const matrix = QrCode.encodeSegments(segments, QrCode.Ecc.MEDIUM);
    const canvas = document.createElement('canvas');
    const margin = 4;
    const width = matrix.size + margin * 2;
    const scale = Math.ceil(800 / width);
    canvas.width = canvas.height = width * scale;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let row = 0; row < matrix.size; row++) {
      for (let col = 0; col < matrix.size; col++) {
        if (matrix.getModule(col, row)) {
          ctx.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
        }
      }
    }
    return canvas.toDataURL('image/png');
  }

  function escapeText(value) {
    return String(value || '').replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
  }

  // A folded vCard line can contain at most 75 UTF-8 octets, including
  // the continuation space. Iterate over code points to keep characters intact.
  function fold(line) {
    let result = '';
    let length = 0;
    for (const char of line) {
      const size = utf8.encode(char).length;
      if (length + size > 75) {
        result += '\r\n ';
        length = 1;
      }
      result += char;
      length += size;
    }
    return result;
  }

  function telephone(phone) {
    const value = String(phone || '').trim();
    const digits = value.replace(/\D/g, '');
    if (value.startsWith('+')) return '+' + digits;
    if (digits.startsWith('00')) return '+' + digits.slice(2);
    if (/^0[235789]\d{8,9}$/.test(digits)) return '+84' + digits.slice(1);
    if (/^84[235789]\d{8,9}$/.test(digits)) return '+' + digits;
    return digits;
  }

  function card(profile, webURL) {
    const name = String(profile.name || '').trim().replace(/\s+/g, ' ');
    const parts = name.split(' ').map(escapeText);
    const family = parts.length > 1 ? parts.shift() : '';
    const given = parts.pop();
    const url = String(webURL || '').trim().replace(/[\r\n]/g, '').replace(/ /g, '%20');
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + [family, given, parts.join(' '), '', ''].join(';'),
      'FN:' + escapeText(name),
      profile.role && 'TITLE:' + escapeText(profile.role),
      ...(profile.phones || []).map(value=>'TEL;TYPE=CELL:' + telephone(value)),
      ...(profile.emails || []).map(value=>'EMAIL;TYPE=INTERNET:' + escapeText(value)),
      url && 'URL:' + url,
      'END:VCARD'
    ].filter(Boolean).map(fold).join('\r\n') + '\r\n';
  }

  function cardLink(cardText) {
    return 'data:text/vcard;charset=utf-8,' + encodeURIComponent(cardText);
  }

  window.CVQContact = Object.freeze({ qr, card, cardLink });
})();
