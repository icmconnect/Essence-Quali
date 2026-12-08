/** Reduz fotos antes do envio (rede ruim em unidades de saúde). PDFs e outros arquivos passam direto. */
export async function reduzirImagem(file: File, max = 1600): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.8));
  } catch {
    return file;
  }
}

export function extensaoDe(nome: string, tipo: string): string {
  const m = nome.match(/\.([a-zA-Z0-9]{1,5})$/);
  if (tipo === 'image/jpeg') return 'jpg';
  return (m?.[1] ?? 'bin').toLowerCase();
}
