/**
 * @file src/components/store/StoreLocationPage.tsx
 * @description Trang bản đồ chỉ vị trí cửa hàng GPA Tools (Gia Phúc Ân) với bản đồ tương tác OpenStreetMap,
 * thông tin địa chỉ, giờ mở cửa, nút sao chép địa chỉ và chỉ đường trực tiếp.
 */

import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Navigation,
  PhoneCall,
  Store,
} from 'lucide-react';
import { PUBLIC_IMAGES } from '../../data/imageAssets';
import { useLiveCatalog } from '../../data/liveCatalog';
import { IndustrialPageBanner } from '../common/IndustrialPageBanner';

export interface StoreBranch {
  id: string;
  label: string;
  city: string;
  address: string;
  hours: string;
  phone: string;
  lat: number;
  lng: number;
  bbox: string;
}

export const STORE_BRANCHES: StoreBranch[] = [
  {
    id: 'pm',
    label: 'TX Phú Mỹ (Trụ sở chính)',
    city: 'TX Phú Mỹ, Bà Rịa - Vũng Tàu',
    address: '352 Độc Lập (QL 51), Phường Phú Mỹ, TX Phú Mỹ',
    hours: 'Mua hàng: 8h - 22h · Bảo hành: 8h - 17h',
    phone: '0977446556',
    lat: 10.5928,
    lng: 107.0496,
    bbox: '107.0410%2C10.5865%2C107.0585%2C10.5990',
  },
];

export const StoreLocationPage: React.FC = () => {
  const { settings: liveSettings } = useLiveCatalog();
  const [copied, setCopied] = useState(false);

  const branch = STORE_BRANCHES[0];
  const displayAddress =
    liveSettings?.address &&
    liveSettings.address !== 'TP. Hồ Chí Minh — Hệ thống phân phối toàn quốc 63 tỉnh thành'
      ? liveSettings.address
      : branch.address;
  const displayPhone =
    liveSettings?.phone && liveSettings.phone !== '1800-6868'
      ? liveSettings.phone
      : branch.phone;

  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${branch.bbox}&layer=mapnik&marker=${branch.lat}%2C${branch.lng}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`;
  const osmLargeUrl = `https://www.openstreetmap.org/?mlat=${branch.lat}&mlon=${branch.lng}#map=17/${branch.lat}/${branch.lng}`;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(displayAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Vị trí cửa hàng GPA Tools"
      className="mx-auto max-w-[1360px] px-3 py-5 sm:px-6 sm:py-8 lg:px-8"
    >
      <IndustrialPageBanner
        imageUrl={PUBLIC_IMAGES.bannerHeroCordlessCombo}
        imageAlt="Showroom và trung tâm bảo hành thiết bị GPA Tools"
        eyebrow="Showroom & trung tâm bảo hành"
        title="Vị trí cửa hàng"
        description="Đến trực tiếp showroom để cầm thử máy, kiểm tra lực siết, test mối hàn và nhận tư vấn kỹ thuật miễn phí từ đội ngũ GPA Tools."
        accent="red"
        compact
        className="mb-5 sm:mb-6"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        {/* Cột thông tin chi nhánh */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E4E7] bg-white p-5 shadow-xs">
          <div className="flex items-start gap-3 border-b border-[#F4F4F5] pb-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white shadow-xs">
              <Store className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="inline-block rounded bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#DC2626]">
                Trụ sở chính
              </span>
              <h2 className="mt-1 text-base font-bold text-[#0A0A0A]">
                {branch.label}
              </h2>
              <p className="text-xs text-[#71717A]">{branch.city}</p>
            </div>
          </div>

          <div className="space-y-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#71717A]">
                  Địa chỉ
                </div>
                <div className="mt-0.5 font-semibold text-[#0A0A0A]">{displayAddress}</div>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                      <span className="text-[#059669]">Đã sao chép địa chỉ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sao chép địa chỉ</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#71717A]">
                  Giờ mở cửa
                </div>
                <div className="mt-0.5 font-medium text-[#18181B]">{branch.hours}</div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#71717A]">
                  Hotline &amp; Zalo
                </div>
                <a
                  href={`tel:${displayPhone}`}
                  className="mt-0.5 inline-block font-mono text-base font-extrabold text-[#DC2626] hover:underline"
                >
                  {displayPhone}
                </a>
              </div>
            </div>
          </div>

          <div className="mt-auto flex flex-col gap-2.5 pt-3 border-t border-[#F4F4F5]">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#B91C1C]"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Chỉ đường ngay</span>
            </a>
            <a
              href={osmLargeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2 text-xs font-bold text-[#18181B] transition-colors hover:border-[#0A0A0A] hover:bg-white"
            >
              <span>Mở bản đồ toàn màn hình</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Khung bản đồ tương tác lớn */}
        <div className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5 text-xs font-semibold text-[#3F3F46]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
              <span>Bản đồ vị trí showroom GPA Tools</span>
            </span>
            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
              {branch.lat.toFixed(4)}, {branch.lng.toFixed(4)}
            </span>
          </div>
          <iframe
            title={`Bản đồ vị trí cửa hàng GPA Tools ${branch.city}`}
            src={osmEmbedUrl}
            loading="lazy"
            className="h-[360px] w-full border-0 sm:h-[480px] lg:h-[520px]"
          />
        </div>
      </div>
    </section>
  );
};
