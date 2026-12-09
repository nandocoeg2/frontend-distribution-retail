const fs = require('fs');
const dir = 'src/components/companies/';
const rw = (p, f) => {
  let s = fs.readFileSync(dir + p, 'utf8');
  const o = s;
  s = f(s);
  if (s === o) throw new Error('no change ' + p);
  fs.writeFileSync(dir + p, s);
};
const before = "name === 'invoice_logo_scale' ? e.target.valueAsNumber : value";
const after = 'SCALE_FIELDS.includes(name) ? e.target.valueAsNumber : value';
for (const f of ['AddCompanyModal.jsx', 'EditCompanyModal.jsx', 'CompanyDetailCard.jsx']) {
  rw(f, (s) => {
    s = s.replace(before, after);
    s = s.replace(/^(\s*)invoice_logo_scale: (.*),\r?\n/m, (m, i, v) =>
      m +
      i + 'signature_surat_jalan_scale: ' + v.replace('invoice_logo_scale', 'signature_surat_jalan_scale') + ',\n' +
      i + 'signature_invoice_scale: ' + v.replace('invoice_logo_scale', 'signature_invoice_scale') + ',\n');
    const last = [...s.matchAll(/^import .*;\r?\n/gm)].pop();
    const at = last.index + last[0].length;
    return s.slice(0, at) +
      "\nconst SCALE_FIELDS = ['invoice_logo_scale', 'signature_surat_jalan_scale', 'signature_invoice_scale'];\n" +
      s.slice(at);
  });
}
const slider = (label, name) => `          <label className="mt-3 block text-sm font-medium text-gray-700">
            ${label} ({formData.${name} ?? 100}%)
            <input
              type="range"
              name="${name}"
              min={50}
              max={300}
              value={formData.${name} ?? 100}
              onChange={handleInputChange}
              className="block w-full"
            />
          </label>
`;
rw('CompanyForm.jsx', (s) => {
  s = s.replace(
    '            onImageRemove={onSignatureImageRemove}\n          />\n',
    '            onImageRemove={onSignatureImageRemove}\n          />\n' +
      slider('Ukuran tanda tangan surat jalan', 'signature_surat_jalan_scale'));
  s = s.replace(
    '            onImageRemove={onSignatureInvoiceImageRemove}\n          />\n',
    '            onImageRemove={onSignatureInvoiceImageRemove}\n          />\n' +
      slider('Ukuran tanda tangan invoice', 'signature_invoice_scale'));
  return s;
});
