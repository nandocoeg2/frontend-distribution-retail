const MASTER_DATA_PATTERN = /schedule price|master data/i;

// Ciri error teknis (Prisma, stack trace, path server) yang tidak perlu dilihat user.
const TECHNICAL_PATTERN = /invalid `|prisma|invocation|\/app\/dist\/|\.js:\d+|\.ts:\d+|\bat\s+\S+\s+\(|Expected \w+\./i;
const MAX_MESSAGE_LENGTH = 300;

export const isTechnicalError = (errorMessage) =>
  typeof errorMessage === 'string' &&
  (TECHNICAL_PATTERN.test(errorMessage) || errorMessage.length > MAX_MESSAGE_LENGTH);

const explainCause = (errorMessage) => {
  if (errorMessage === 'Unauthorized') {
    return 'Sesi login sudah habis. Silakan login ulang.';
  }
  if (isTechnicalError(errorMessage)) {
    return 'Terjadi kesalahan pada sistem saat menyimpan data. Silakan coba lagi, dan hubungi tim support jika masih berulang.';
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
