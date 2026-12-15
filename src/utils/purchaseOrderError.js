const MASTER_DATA_PATTERN = /schedule price|master data/i;

const explainCause = (errorMessage) => {
  if (errorMessage === 'Unauthorized') {
    return 'Sesi login sudah habis. Silakan login ulang.';
  }
  return errorMessage;
};

// Isi popup saat input PO manual gagal: penyebab asli dari server, dengan saran
// Schedule Price hanya jika memang itu masalahnya.
export const buildCreatePoErrorMessage = (errorMessage) => {
  const parts = [
    'Pembuatan Purchase Order GAGAL.',
    'Data PO TIDAK dimasukkan ke dalam sistem.',
    `📋 Penyebab:\n${explainCause(errorMessage)}`,
  ];

  if (MASTER_DATA_PATTERN.test(errorMessage)) {
    parts.push('Silakan pastikan Schedule Price dan Master Data sudah lengkap sebelum mencoba kembali.');
  }

  return parts.join('\n\n');
};
