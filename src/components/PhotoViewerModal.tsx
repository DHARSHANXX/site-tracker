import React, { useEffect, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface PhotoViewerModalProps {
  photoPath: string | null;
  title?: string;
  onClose: () => void;
}

export const PhotoViewerModal: React.FC<PhotoViewerModalProps> = ({
  photoPath,
  title = 'Bill Photo',
  onClose,
}) => {
  const { getBillPhotoUrl } = useApp();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!photoPath) {
      setUrl(null);
      return;
    }
    setLoading(true);
    getBillPhotoUrl(photoPath).then((res) => {
      if (active) {
        setUrl(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [photoPath, getBillPhotoUrl]);

  if (!photoPath) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          <div className="flex items-center gap-2">
            {url && (
              <a
                href={url}
                download={`bill-${photoPath.split('/').pop() ?? 'photo.jpg'}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Download className="h-4 w-4" />
                Save
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close photo"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
          {loading ? (
            <div className="flex flex-col items-center gap-2 py-16 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-sm">Loading bill photo...</span>
            </div>
          ) : url ? (
            <img
              src={url}
              alt={title}
              className="max-h-[72vh] w-auto rounded-lg object-contain shadow-md"
            />
          ) : (
            <p className="py-16 text-sm text-slate-500">
              Bill photo could not be loaded or you do not have permission to view it.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
