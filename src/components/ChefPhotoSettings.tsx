import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, RotateCcw, Save, Upload } from 'lucide-react';
import type { SiteConfig, SiteMedia } from '../types/menu';
import { compressChefPhoto } from '../lib/imageUpload';
import { isValidPhotoUrl, LIMITS } from '../lib/validation';

interface ChefPhotoSettingsProps {
  config: SiteConfig;
  activePhotoSrc: string;
  onSaveConfig: (next: SiteConfig) => Promise<void>;
  onUploadPhoto: (media: SiteMedia) => Promise<void>;
  onResetPhoto: () => Promise<void>;
}

export function ChefPhotoSettings({
  config,
  activePhotoSrc,
  onSaveConfig,
  onUploadPhoto,
  onResetPhoto,
}: ChefPhotoSettingsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<SiteConfig>(config);
  const [photoUrlDraft, setPhotoUrlDraft] = useState(
    config.useUploadedPhoto ? '' : config.chefPhotoUrl,
  );
  const [pendingMedia, setPendingMedia] = useState<SiteMedia | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const previewSrc = pendingMedia ? pendingMedia.dataUrl : activePhotoSrc;

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    try {
      const compressed = await compressChefPhoto(file);
      setPendingMedia({ dataUrl: compressed.dataUrl, mimeType: compressed.mimeType });
      setStatusMessage(
        `تم تجهيز الصورة (${Math.round(compressed.sizeBytes / 1024)} ك.ب). اضغط "حفظ صورة الشيف الجديدة" لتطبيقها.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSaveUploadedPhoto() {
    if (!pendingMedia) return;
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await onUploadPhoto(pendingMedia);
      setPendingMedia(null);
      setStatusMessage('تم تحديث صورة الشيف بنجاح وتظهر الآن لكل العملاء.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleApplyPhotoUrl() {
    setErrorMessage('');
    setStatusMessage('');
    const trimmed = photoUrlDraft.trim();
    if (!isValidPhotoUrl(trimmed)) {
      setErrorMessage('يرجى إدخال رابط صورة يبدأ بـ https:// أو /assets/.');
      return;
    }
    setIsBusy(true);
    try {
      const next: SiteConfig = { ...form, chefPhotoUrl: trimmed, useUploadedPhoto: false };
      await onSaveConfig(next);
      setForm(next);
      setPendingMedia(null);
      setStatusMessage('تم تحديث صورة الشيف من الرابط بنجاح.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تحديث رابط الصورة.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleReset() {
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await onResetPhoto();
      setPendingMedia(null);
      setPhotoUrlDraft('/assets/chef-portrait.jpg');
      setStatusMessage('تمت استعادة صورة الشيف الأصلية.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر استعادة الصورة.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSaveInfo(e: FormEvent) {
    e.preventDefault();
    setIsBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const next: SiteConfig = {
        ...form,
        restaurantName: form.restaurantName.trim() || config.restaurantName,
        slogan: form.slogan.trim(),
        deliveryPhone1: form.deliveryPhone1.trim(),
        deliveryPhone2: form.deliveryPhone2.trim(),
        complaintsPhone: form.complaintsPhone.trim(),
        address: form.address.trim(),
        chefNote: form.chefNote.trim(),
        useUploadedPhoto: config.useUploadedPhoto,
        chefPhotoUrl: config.chefPhotoUrl,
      };
      await onSaveConfig(next);
      setStatusMessage('تم حفظ بيانات المطعم وأرقام التوصيل بنجاح.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ البيانات.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-[#b81d18]/10 border border-[#b81d18]/30 text-[#941410] text-sm font-bold">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="p-4 rounded-2xl bg-[#e8ad26]/20 border border-[#c98f12]/40 text-[#1e1b18] text-sm font-bold">
          {statusMessage}
        </div>
      )}

      {/* Chef Portrait Live Preview & Upload Card */}
      <div className="bg-[#fffdf7] border border-[#1e1b18]/15 rounded-3xl overflow-hidden">
        <div className="bg-[#b81d18] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full border-[5px] border-[#faf5ea] bg-[#faf5ea] overflow-hidden shrink-0 shadow-lg">
            <img
              src={previewSrc}
              alt={form.restaurantName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.06]"
            />
          </div>
          <div className="text-center sm:text-right flex-1">
            <h3 className="font-display text-2xl sm:text-3xl font-black text-white">
              {form.restaurantName || 'الشيف الطاهر'}
            </h3>
            <p className="mt-1 font-display text-sm sm:text-base font-bold text-[#f6c84c]">
              {form.slogan}
            </p>
            <p className="mt-2 text-xs text-white/80">
              معاينة مباشرة لشكل صورة الشيف في أعلى المنيو الإلكتروني
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#e8ad26] text-[#1e1b18] font-display font-bold text-sm hover:bg-[#d89c17] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Camera size={18} />
              <span>اختيار صورة من الجهاز</span>
            </button>

            {pendingMedia && (
              <button
                type="button"
                onClick={handleSaveUploadedPhoto}
                disabled={isBusy}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Upload size={18} />
                <span>{isBusy ? 'جارٍ الرفع...' : 'حفظ صورة الشيف الجديدة'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              disabled={isBusy}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full border border-[#1e1b18]/20 text-[#1e1b18] font-display font-bold text-sm hover:bg-[#f2ead8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>استعادة الصورة الأصلية</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#1e1b18]/10">
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-2">
              أو استخدم رابط صورة مباشر (HTTPS)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                dir="ltr"
                value={photoUrlDraft}
                onChange={(e) => setPhotoUrlDraft(e.target.value)}
                maxLength={LIMITS.chefPhotoUrl}
                placeholder="https://example.com/chef.jpg"
                className="flex-1 h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm text-[#1e1b18] focus:outline-none focus:border-[#b81d18]"
              />
              <button
                type="button"
                onClick={handleApplyPhotoUrl}
                disabled={isBusy || !photoUrlDraft.trim()}
                className="h-11 px-5 rounded-xl bg-[#1e1b18] text-white font-display font-bold text-sm hover:bg-[#3a342e] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                تطبيق الرابط
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Restaurant Details Form */}
      <form
        onSubmit={handleSaveInfo}
        className="bg-[#fffdf7] border border-[#1e1b18]/15 rounded-3xl p-6 space-y-5"
      >
        <h3 className="font-display text-xl font-black text-[#1e1b18]">
          بيانات المطعم وأرقام التوصيل
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              اسم المطعم
            </label>
            <input
              type="text"
              value={form.restaurantName}
              onChange={(e) => setForm((p) => ({ ...p, restaurantName: e.target.value }))}
              maxLength={LIMITS.restaurantName}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm focus:outline-none focus:border-[#b81d18]"
              required
            />
          </div>
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              الشعار
            </label>
            <input
              type="text"
              value={form.slogan}
              onChange={(e) => setForm((p) => ({ ...p, slogan: e.target.value }))}
              maxLength={LIMITS.slogan}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm focus:outline-none focus:border-[#b81d18]"
            />
          </div>
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              رقم التوصيل الأول
            </label>
            <input
              type="tel"
              dir="ltr"
              value={form.deliveryPhone1}
              onChange={(e) => setForm((p) => ({ ...p, deliveryPhone1: e.target.value }))}
              maxLength={LIMITS.phone}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm tabular-nums focus:outline-none focus:border-[#b81d18]"
            />
          </div>
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              رقم التوصيل الثاني
            </label>
            <input
              type="tel"
              dir="ltr"
              value={form.deliveryPhone2}
              onChange={(e) => setForm((p) => ({ ...p, deliveryPhone2: e.target.value }))}
              maxLength={LIMITS.phone}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm tabular-nums focus:outline-none focus:border-[#b81d18]"
            />
          </div>
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              رقم الشكاوى والمقترحات
            </label>
            <input
              type="tel"
              dir="ltr"
              value={form.complaintsPhone}
              onChange={(e) => setForm((p) => ({ ...p, complaintsPhone: e.target.value }))}
              maxLength={LIMITS.phone}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm tabular-nums focus:outline-none focus:border-[#b81d18]"
            />
          </div>
          <div>
            <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
              ملاحظة إضافية
            </label>
            <input
              type="text"
              value={form.chefNote}
              onChange={(e) => setForm((p) => ({ ...p, chefNote: e.target.value }))}
              maxLength={LIMITS.chefNote}
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm focus:outline-none focus:border-[#b81d18]"
            />
          </div>
        </div>

        <div>
          <label className="block font-display text-sm font-bold text-[#1e1b18] mb-1.5">
            العنوان
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            maxLength={LIMITS.address}
            className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#1e1b18]/20 text-sm focus:outline-none focus:border-[#b81d18]"
          />
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#b81d18] text-white font-display font-bold text-sm hover:bg-[#941410] disabled:opacity-60 transition-colors cursor-pointer"
        >
          <Save size={18} />
          <span>{isBusy ? 'جارٍ الحفظ...' : 'حفظ بيانات المطعم'}</span>
        </button>
      </form>
    </div>
  );
}
