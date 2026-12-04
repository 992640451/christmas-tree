export const MAX_PHOTOS = 24;
const MAX_FILE_BYTES = 40 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2560;

function canvasBlob(canvas, type) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("图片转换失败"))),
      type,
      0.92,
    );
  });
}

async function decodePhoto(file) {
  // Use native decoding (including EXIF orientation); retain an Image fallback
  // for browsers that cannot decode this format through createImageBitmap.
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      /* Try the browser's image decoder next. */
    }
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => {
        image.src = "";
        URL.revokeObjectURL(url);
      },
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function prepareLocalPhotos(files, onProgress, isCurrent) {
  const input = Array.from(files);
  const urls = [],
    rejected = [];
  let limited = 0;
  try {
    // Deliberately decode one original at a time. A set of full-resolution phone
    // photos can otherwise occupy hundreds of MB before thumbnails are baked.
    for (let index = 0; index < input.length; index++) {
      if (!isCurrent()) break;
      const file = input[index];
      if (urls.length === MAX_PHOTOS) {
        limited = input.length - index;
        break;
      }
      onProgress({ completed: index, total: input.length });
      const supported =
        /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name) ||
        /^image\/(jpeg|png|webp|hei[cf])$/i.test(file.type);
      if (!supported || file.size > MAX_FILE_BYTES) {
        rejected.push({
          name: file.name,
          reason: supported ? "超过 40 MB" : "格式不支持",
        });
        continue;
      }
      let decoded;
      let canvas;
      try {
        decoded = await decodePhoto(file);
        if (!isCurrent()) break;
        if (!decoded.width || !decoded.height) throw new Error("图片尺寸无效");
        const scale = Math.min(
          1,
          MAX_IMAGE_EDGE / Math.max(decoded.width, decoded.height),
        );
        canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(decoded.width * scale));
        canvas.height = Math.max(1, Math.round(decoded.height * scale));
        const context = canvas.getContext("2d");
        context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
        const preserveAlpha =
          /png|webp/i.test(file.type) || /\.(png|webp)$/i.test(file.name);
        const blob = await canvasBlob(
          canvas,
          preserveAlpha ? "image/png" : "image/jpeg",
        );
        if (!isCurrent()) break;
        urls.push(URL.createObjectURL(blob));
      } catch {
        rejected.push({
          name: file.name,
          reason: /hei[cf]/i.test(file.type + file.name)
            ? "当前浏览器无法读取 HEIC，请转换为 JPEG 后选择"
            : "无法读取图片",
        });
      } finally {
        decoded?.release();
        if (canvas) {
          canvas.width = 1;
          canvas.height = 1;
        }
      }
    }
    return { urls, rejected, limited };
  } catch (error) {
    urls.forEach(URL.revokeObjectURL);
    throw error;
  }
}
