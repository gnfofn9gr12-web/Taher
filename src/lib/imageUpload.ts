import { DATA_URL_PATTERN, LIMITS } from './validation';

export interface CompressedPhoto {
  dataUrl: string;
  mimeType: 'image/jpeg';
  sizeBytes: number;
}

/**
 * Center-crops and compresses an uploaded image into a crisp square JPEG
 * strictly within the Firestore site_media/chef_photo boundary (<= 220KB).
 */
export async function compressChefPhoto(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }

  const imageBitmap = await createImageBitmapFromFile(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر معالجة الصورة في هذا المتصفح.');
  }

  // Crop centered square to fit the circular chef portrait seamlessly
  const side = Math.min(imageBitmap.width, imageBitmap.height);
  const sx = Math.floor((imageBitmap.width - side) / 2);
  const sy = Math.floor((imageBitmap.height - side) / 2);

  const dimensionAttempts = [420, 360, 300, 240];
  const qualityAttempts = [0.84, 0.74, 0.64, 0.52];

  for (const size of dimensionAttempts) {
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = '#faf5ea';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(imageBitmap, sx, sy, side, side, 0, 0, size, size);

    for (const quality of qualityAttempts) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= LIMITS.mediaDataUrl - 10000 && DATA_URL_PATTERN.test(dataUrl)) {
        return {
          dataUrl,
          mimeType: 'image/jpeg',
          sizeBytes: Math.round((dataUrl.length * 3) / 4),
        };
      }
    }
  }

  throw new Error('حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أصغر.');
}

function createImageBitmapFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('الملف المحدد ليس صورة صالحة.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
