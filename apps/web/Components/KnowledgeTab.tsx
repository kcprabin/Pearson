import React, { useState } from 'react';
import {
  Upload,
  FileText,
  FileImage,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  BookOpen,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Save,
} from 'lucide-react';
import type { MenuItem, KnowledgeDocument } from '../types/dashboard';

interface KnowledgeTabProps {
  botId?: string;
  documents: KnowledgeDocument[];
  menuItems: MenuItem[];
  policies: string;
  onUploadDocument: (file: File) => Promise<void>;
  onDeleteDocument: (id: number | string) => Promise<void>;
  onCreateMenuItem: (item: {
    name: string;
    category: string;
    price: number;
    description: string;
    available: boolean;
  }) => Promise<void>;
  onUpdateMenuItem: (
    id: number | string,
    patch: Partial<{
      name: string;
      category: string;
      price: number;
      description: string;
      available: boolean;
    }>,
  ) => Promise<void>;
  onDeleteMenuItem: (id: number | string) => Promise<void>;
  onSavePolicies: (policies: string) => Promise<void>;
  onSyncKnowledge: () => Promise<boolean>;
}

export const KnowledgeTab: React.FC<KnowledgeTabProps> = ({
  botId,
  documents,
  menuItems,
  policies,
  onUploadDocument,
  onDeleteDocument,
  onCreateMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onSavePolicies,
  onSyncKnowledge,
}) => {
  const [menuSearch, setMenuSearch] = useState('');
  const [showDishModal, setShowDishModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState('Mains');
  const [dishPrice, setDishPrice] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishAvailable, setDishAvailable] = useState(true);
  const [savingDish, setSavingDish] = useState(false);

  const [editedPolicyDraft, setEditedPolicyDraft] = useState<string | null>(null);
  const policyDraft = editedPolicyDraft ?? policies;
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setDishName('');
    setDishCategory('Mains');
    setDishPrice('');
    setDishDesc('');
    setDishAvailable(true);
    setShowDishModal(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setDishName(item.name);
    setDishCategory(item.category);
    setDishPrice(String(item.price));
    setDishDesc(item.description);
    setDishAvailable(item.available);
    setShowDishModal(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(e.target.files)) {
        await onUploadDocument(file);
      }
      notify('Document saved to PostgreSQL and indexed into pgvector.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim() || dishPrice === '') return;
    setSavingDish(true);
    try {
      const payload = {
        name: dishName.trim(),
        category: dishCategory,
        price: parseFloat(dishPrice) || 0,
        description: dishDesc.trim(),
        available: dishAvailable,
      };
      if (editingItem) {
        await onUpdateMenuItem(editingItem.id, payload);
        notify(`Updated "${payload.name}" and synced pgvector.`);
      } else {
        await onCreateMenuItem(payload);
        notify(`Added "${payload.name}" and synced pgvector.`);
      }
      setShowDishModal(false);
    } finally {
      setSavingDish(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    await onUpdateMenuItem(item.id, { available: !item.available });
    notify(
      `"${item.name}" marked ${!item.available ? 'Available' : 'Out of Stock'} in pgvector.`,
    );
  };

  const handleSavePolicies = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      await onSavePolicies(policyDraft);
      setEditedPolicyDraft(null);
      notify('Restaurant policies saved and synced to pgvector.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const ok = await onSyncKnowledge();
      notify(
        ok
          ? 'pgvector knowledge base synchronized cleanly.'
          : 'Knowledge sync queued via Kafka.',
      );
    } finally {
      setSyncing(false);
    }
  };

  const filteredMenu = menuItems.filter(
    (m) =>
      m.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      m.category.toLowerCase().includes(menuSearch.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="eyebrow text-slate-500">
            PGVECTOR RAG KNOWLEDGE BASE {botId ? `· BOT ${botId}` : ''}
          </span>
          <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900">
            Menu Items, Pricing &amp; Policies
          </h2>
          <p className="text-xs text-slate-500">
            Stored in PostgreSQL and embedded into pgvector scoped strictly to your WhatsApp bot_id
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Syncing...' : 'Sync pgvector'}</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#d9e85a] px-3.5 py-2 text-xs font-bold text-[#143936] transition hover:bg-[#cbdc3f]"
          >
            <Plus size={15} />
            <span>Add Menu Dish</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Restaurant Policies & FAQ Editor */}
      <form onSubmit={handleSavePolicies} className="panel space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#153e3b]" />
            <div>
              <h3 className="font-['Space_Grotesk'] text-base font-bold text-slate-900">
                Restaurant Policies, Hours &amp; FAQ
              </h3>
              <p className="text-xs text-slate-500">
                Used by the LangGraph agent to answer hours, delivery, allergen, and cancellation questions
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPolicy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#143d3a] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1e534f] disabled:opacity-50"
          >
            <Save size={13} />
            <span>{savingPolicy ? 'Saving...' : 'Save Policies'}</span>
          </button>
        </div>

        <textarea
          rows={4}
          value={policyDraft}
          onChange={(e) => setEditedPolicyDraft(e.target.value)}
          placeholder="Enter opening hours, delivery zones, minimum order, allergen disclaimers, cancellation window..."
          className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-800 focus:border-[#76a495] focus:outline-none focus:ring-1 focus:ring-[#76a495]"
        />
      </form>

      {/* Live Menu Catalog Table */}
      <div className="panel">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-['Space_Grotesk'] text-base font-bold text-slate-900">
              Live Dish Catalog ({menuItems.length})
            </h3>
            <p className="text-xs text-slate-500">
              Edit pricing or toggle availability — updates sync automatically to pgvector
            </p>
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder="Search dishes or categories..."
              className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#76a495]"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {filteredMenu.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No menu items yet. Click &quot;Add Menu Dish&quot; or upload a menu document below.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Dish</th>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 font-semibold">Price</th>
                  <th className="px-3 py-2.5 font-semibold">Availability</th>
                  <th className="px-3 py-2.5 font-semibold">Description</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMenu.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{m.name}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-700">
                        {m.category}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-emerald-800">
                      ${Number(m.price).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailability(m)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition ${
                          m.available
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {m.available ? 'Available' : 'Out of Stock'}
                      </button>
                    </td>
                    <td className="max-w-xs px-3 py-2.5 text-slate-500 truncate">
                      {m.description}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="text-slate-400 hover:text-[#143d3a]"
                          title="Edit dish"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMenuItem(m.id)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Delete dish"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Upload Zone */}
      <div className="upload-zone rounded-xl border-2 border-dashed border-[#adc7b9] bg-[#f5f9f6] p-8 text-center">
        <input
          type="file"
          id="doc-upload"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.txt,.md,.csv,.json"
          onChange={(e) => void handleFileUpload(e)}
        />
        <label htmlFor="doc-upload" className="cursor-pointer">
          <div className="upload-cloud mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#dbeae1] text-[#204d49]">
            <Upload size={22} />
          </div>
          <h3 className="mt-3 font-['Space_Grotesk'] text-base font-bold text-[#19403d]">
            {uploading
              ? 'Uploading & indexing into pgvector...'
              : 'Drop restaurant menus, specials, or policy files here, or browse'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            PDF, PNG, JPG, TXT, MD, CSV, or JSON · Scoped strictly to your bot_id
          </p>
        </label>
      </div>

      {/* Indexed Documents List */}
      <div className="panel">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-[#153e3b]" />
            <h3 className="font-['Space_Grotesk'] text-base font-bold text-slate-900">
              Indexed Knowledge Documents ({documents.length})
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
            <CheckCircle2 size={13} className="text-emerald-500" />
            <span>pgvector Scoped</span>
          </span>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {documents.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No uploaded documents yet.
            </p>
          ) : (
            documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-[#1b4845]">
                    {doc.type === 'PDF' || doc.type === 'TXT' || doc.type === 'MD' ? (
                      <FileText size={18} />
                    ) : (
                      <FileImage size={18} />
                    )}
                  </div>
                  <div>
                    <strong className="text-xs font-semibold text-slate-900">
                      {doc.name}
                    </strong>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{doc.size}</span>
                      <span>•</span>
                      <span>{doc.uploadedAt}</span>
                      {doc.chunksIndexed !== undefined && doc.chunksIndexed > 0 && (
                        <>
                          <span>•</span>
                          <span>{doc.chunksIndexed} chunks</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                      doc.status === 'failed'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {doc.status === 'indexed'
                      ? 'Indexed · pgvector'
                      : doc.status.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDeleteDocument(doc.id)}
                    className="rounded p-1 text-slate-400 hover:text-rose-600"
                    title="Remove document"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add / Edit Dish Modal */}
      {showDishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">
              {editingItem ? 'Edit Menu Dish' : 'Add New Dish to Menu'}
            </h3>
            <form onSubmit={(e) => void handleSaveDish(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Dish Name
                </label>
                <input
                  type="text"
                  required
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder="e.g. Saffron Risotto"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Category
                  </label>
                  <select
                    value={dishCategory}
                    onChange={(e) => setDishCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="Mains">Mains</option>
                    <option value="Appetizers">Appetizers</option>
                    <option value="Pizza">Pizza</option>
                    <option value="Desserts">Desserts</option>
                    <option value="Beverages">Beverages</option>
                    <option value="Specials">Specials</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                    placeholder="18.50"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Description &amp; Allergens
                </label>
                <textarea
                  rows={2}
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  placeholder="Ingredients, spice level, allergen notice..."
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={dishAvailable}
                  onChange={(e) => setDishAvailable(e.target.checked)}
                />
                <span>Available for WhatsApp orders</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDishModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDish}
                  className="rounded-lg bg-[#d9e85a] px-4 py-1.5 text-xs font-bold text-[#143936] disabled:opacity-50"
                >
                  {savingDish ? 'Saving...' : editingItem ? 'Update Dish' : 'Save Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
