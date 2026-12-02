import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Trash2,
  Plus,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { KnowledgeDocument, MenuItem } from '../../types/dashboard';

interface MenuRagTabProps {
  documents: KnowledgeDocument[];
  menuItems: MenuItem[];
  currency?: string;
  onUploadDocument: (
    file: File,
    onProgress?: (pct: number) => void,
  ) => Promise<KnowledgeDocument>;
  onRemoveDocument: (id: number | string) => Promise<void>;
  onToggleMenuItemStock: (
    id: number | string,
    available: boolean,
  ) => Promise<void>;
  onAddMenuItem: (item: {
    name: string;
    category: string;
    price: number;
    description?: string;
  }) => Promise<void>;
  onRemoveMenuItem: (id: number | string) => Promise<void>;
}

export const MenuRagTab: React.FC<MenuRagTabProps> = ({
  documents,
  menuItems,
  currency = 'USD',
  onUploadDocument,
  onRemoveDocument,
  onToggleMenuItemStock,
  onAddMenuItem,
  onRemoveMenuItem,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Mains');
  const [newPrice, setNewPrice] = useState('');
  const [addingItem, setAddingItem] = useState(false);

  const symbol = currency === 'NPR' ? 'रू ' : currency === 'EUR' ? '€' : '$';

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploadError(null);
    setUploadProgress(5);
    try {
      await onUploadDocument(file, (pct) => setUploadProgress(pct));
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to upload and index document.',
      );
    } finally {
      setTimeout(() => setUploadProgress(null), 600);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(newPrice);
    if (!newName.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) return;
    setAddingItem(true);
    try {
      await onAddMenuItem({
        name: newName.trim(),
        category: newCategory.trim() || 'Mains',
        price: parsedPrice,
      });
      setNewName('');
      setNewPrice('');
    } finally {
      setAddingItem(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* RAG Document Uploader */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Menu &amp; RAG Knowledge Base (pgvector)
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Upload menus, allergen sheets, or policies (.pdf, .csv, .txt, .md, .png, .jpg) to index into pgvector.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
            <Database size={12} />
            pgvector Ready · {documents.length} {documents.length === 1 ? 'doc' : 'docs'}
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
              : 'border-zinc-200 bg-zinc-50/60 hover:border-emerald-400 dark:border-zinc-800 dark:bg-zinc-950/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.csv,.txt,.md,.json,.png,.jpg,.jpeg"
            onChange={(e) => void handleFiles(e.target.files)}
            className="hidden"
          />
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
            {uploadProgress !== null ? (
              <Loader2 size={22} className="animate-spin" />
            ) : (
              <UploadCloud size={22} />
            )}
          </div>
          <p className="mt-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {uploadProgress !== null
              ? `Uploading & indexing into pgvector (${uploadProgress}%)...`
              : 'Drop menu file here or click to browse'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Supports PDF, CSV, TXT, MD, JSON, PNG, JPG
          </p>

          {uploadProgress !== null && (
            <div className="mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                style={{ width: `${uploadProgress}%` }}
                className="h-full bg-emerald-500 transition-all duration-200"
              />
            </div>
          )}
        </div>

        {uploadError && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle size={14} className="shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {documents.length > 0 && (
          <div className="mt-5 divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    <FileText size={15} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {doc.name || doc.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {doc.type} · {doc.size} · {doc.chunksIndexed ?? 0} chunks · {doc.uploadedAt}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      doc.status === 'indexed'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : doc.status === 'failed'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {doc.status === 'indexed' && <CheckCircle2 size={11} />}
                    {doc.status}
                  </span>

                  <button
                    type="button"
                    onClick={() => void onRemoveDocument(doc.id)}
                    aria-label={`Delete ${doc.name}`}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Menu Items Table */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Menu Items &amp; Live Availability
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Toggle dish stock in real time without re-uploading documents.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddDish}
          className="mb-5 grid gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-12"
        >
          <input
            type="text"
            placeholder="Dish name (e.g. Truffle Fries)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:col-span-5"
          />
          <input
            type="text"
            placeholder="Category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:col-span-3"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Price"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            required
            className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 sm:col-span-2"
          />
          <button
            type="submit"
            disabled={addingItem}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 sm:col-span-2"
          >
            <Plus size={14} />
            Add Dish
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="pb-2.5 font-medium">Dish Name</th>
                <th className="pb-2.5 font-medium">Category</th>
                <th className="pb-2.5 font-medium">Price</th>
                <th className="pb-2.5 font-medium">In Stock</th>
                <th className="pb-2.5 text-right font-medium">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {menuItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {item.name}
                  </td>
                  <td className="py-3 text-zinc-500 dark:text-zinc-400">
                    {item.category}
                  </td>
                  <td className="py-3 font-['DM_Mono'] text-zinc-900 dark:text-zinc-100">
                    {symbol}
                    {Number(item.price).toFixed(2)}
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.available}
                      aria-label={`Toggle stock for ${item.name}`}
                      onClick={() =>
                        void onToggleMenuItemStock(item.id, !item.available)
                      }
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        item.available
                          ? 'bg-emerald-500'
                          : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                          item.available ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void onRemoveMenuItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {menuItems.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400"
                  >
                    No menu items added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
