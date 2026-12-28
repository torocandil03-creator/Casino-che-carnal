import QRCode from 'qrcode';

export function buildTicketPlayUrl(ticketId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('ticket', ticketId);
  return url.toString();
}

export function buildPublicPlayUrl(publicCode: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('codigo', publicCode);
  return url.toString();
}

export async function generateQrDataUrl(text: string, size = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    color: {
      dark: '#0B110E',
      light: '#F7F4EC',
    },
    errorCorrectionLevel: 'M',
  });
}

export async function downloadBrandedQrPng(params: {
  casinoName: string;
  title: string;
  subtitle: string;
  code: string;
  url: string;
  filename: string;
}): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep emerald background card
  ctx.fillStyle = '#0B110E';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle brass frame
  ctx.strokeStyle = '#C99B3B';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  // Brand title
  ctx.fillStyle = '#C99B3B';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CASINO', canvas.width / 2, 108);

  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 48px Georgia, serif';
  ctx.fillText(params.casinoName, canvas.width / 2, 162);

  ctx.fillStyle = '#B8C2BC';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(params.title, canvas.width / 2, 212);

  // QR Container
  const qrData = await generateQrDataUrl(params.url, 420);
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('No se pudo renderizar el QR.'));
    qrImg.src = qrData;
  });

  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(150, 260, 420, 420);
  ctx.drawImage(qrImg, 150, 260, 420, 420);

  // Access code
  ctx.fillStyle = '#B8C2BC';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CÓDIGO DE ACCESO', canvas.width / 2, 742);

  ctx.fillStyle = '#F5F2EB';
  ctx.font = '600 38px monospace';
  ctx.fillText(params.code, canvas.width / 2, 792);

  ctx.fillStyle = '#9BA69F';
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(params.subtitle, canvas.width / 2, 838);

  const link = document.createElement('a');
  link.download = params.filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function compressCoverImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
    img.src = dataUrl;
  });

  const maxWidth = 1280;
  const maxHeight = 720;
  let { width, height } = img;
  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
  width = Math.round(width * ratio);
  height = Math.round(height * ratio);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo comprimir la imagen.');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.78;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > 380000 && quality > 0.35) {
    quality -= 0.1;
    result = canvas.toDataURL('image/jpeg', quality);
  }

  if (result.length > 480000) {
    throw new Error('La imagen sigue siendo muy pesada. Prueba con otra más ligera o pega una URL.');
  }

  return result;
}
