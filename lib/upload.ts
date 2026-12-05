import { photoUploads } from "@/app/actions";

// Nahrání fotek z prohlížeče: zmenšení na max. 1600 px (JPEG) a PUT přes presigned URL.
// Server pak dostane jen klíče souborů v Object Storage.

export async function uploadPhotos(files: File[]) {
  const uploads = await photoUploads(files.length);
  return Promise.all(
    uploads.map(async ({ key, url }, i) => {
      const res = await fetch(url, { method: "PUT", body: await shrinkImage(files[i]), headers: { "Content-Type": "image/jpeg" } });
      if (!res.ok) throw new Error("Upload failed");
      return key;
    }),
  );
}

/** Vybrané soubory z <input type="file"> ve FormData (prázdný výběr = []). */
export const pickedFiles = (form: FormData, name: string) =>
  form.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);

async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.82));
}
