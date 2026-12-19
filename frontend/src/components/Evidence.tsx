'use client';

import { useEffect, useRef, useState } from 'react';
import { api, apiFile } from '@/lib/api';
import { secondary, Notice, useAction } from '@/lib/ui';

type Photo = { id: number; by: string; at: string };

/** Shrinks a phone photo in the browser so it uploads quickly and fits the size limit. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
}

function Thumb({ dealId, photo }: { dealId: number; photo: Photo }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let url = '';
    apiFile(`/deals/${dealId}/files/${photo.id}`).then((u) => { url = u; setSrc(u); }).catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [dealId, photo.id]);

  return src ? (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`Photo added by ${photo.by}`} className="aspect-square w-full rounded-xl object-cover" />
      <span className="mt-1 block truncate text-xs text-slate-500">{photo.by}</span>
    </a>
  ) : <div className="aspect-square rounded-xl bg-slate-100" />;
}

export default function Evidence({ dealId, photos, canAdd, onAdded }: {
  dealId: number; photos: Photo[]; canAdd: boolean; onAdded: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useAction();

  if (!photos.length && !canAdd) return null;

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Photos</h2>
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => <Thumb key={p.id} dealId={dealId} photo={p} />)}
        </div>
      )}
      {canAdd && (
        <>
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            run(async () => {
              await api(`/deals/${dealId}/files`, { data: await shrink(file) });
              onAdded();
            });
          }} />
          <button className={secondary} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Uploading...' : 'Add a photo'}
          </button>
          <Notice error={error} />
        </>
      )}
    </div>
  );
}
