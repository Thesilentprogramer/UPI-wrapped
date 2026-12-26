import { toPng } from 'html-to-image';
import JSZip from 'jszip';

export async function waitForFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
}

export async function renderNodeToPngBlob(node: HTMLElement): Promise<Blob> {
  await waitForFontsReady();
  const dataUrl = await toPng(node, {
    width: 360,
    height: 640,
    pixelRatio: 3, // Crisp 1080×1920 story PNG
    cacheBust: true,
    skipAutoScale: true,
  });

  const res = await fetch(dataUrl);
  return await res.blob();
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareOrDownloadBlob(blob: Blob, fileName: string, title: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title,
        text: 'My UPI Wrapped — generated 100% locally in the browser.',
        files: [file],
      });
      return 'shared';
    } catch (err) {
      // User cancelled share or share failed — fall through only if not abort
      if ((err as DOMException)?.name === 'AbortError') return 'shared';
    }
  }
  triggerDownload(blob, fileName);
  return 'downloaded';
}

export async function bundlePngBlobsAsZip(
  items: Array<{ fileName: string; blob: Blob }>,
  zipName: string
): Promise<void> {
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.fileName, item.blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, zipName);
}
