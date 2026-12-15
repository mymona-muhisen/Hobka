/*
 * Browser side of the admin's coloring uploads: each picture chosen in an <input type=file data-color> is shrunk
 * (longest side 1600 px) and drawn on white, so transparent PNGs keep their lines, then put back into the input
 * as JPEG files in name order. The form then posts as usual.
 */
async function shrink(file: File, i: number): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('blob'))), 'image/jpeg', 0.9));
  return new File([blob], `c${String(i).padStart(3, '0')}.jpg`, { type: 'image/jpeg' });
}

export function shrinkColoringInputs() {
  document.querySelectorAll<HTMLInputElement>('input[type=file][data-color]').forEach((inp) =>
    inp.addEventListener('change', async () => {
      const files = Array.from(inp.files ?? []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      if (!files.length || files.every((f) => f.name.startsWith('c') && f.type === 'image/jpeg' && /^c\d{3}\.jpg$/.test(f.name))) return;
      const btn = inp.form?.querySelector<HTMLButtonElement>('button[type=submit]');
      if (btn) btn.disabled = true;
      try {
        const dt = new DataTransfer();
        for (let i = 0; i < files.length; i++) dt.items.add(await shrink(files[i], i));
        inp.files = dt.files;
      } catch {
        alert('تعذّر فتح إحدى الصور. جرّبي صورة JPG أو PNG.');
        inp.value = '';
      } finally {
        if (btn) btn.disabled = false;
      }
    }),
  );
}
