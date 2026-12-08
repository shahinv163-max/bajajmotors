import {useEffect, useMemo, useState, type FormEvent, type ReactNode} from 'react';
import {
  BR0,
  PH,
  SEC,
  SI0,
  WI0,
  type Banner,
  type Bike,
  type Camp,
  type GalleryPhoto,
  type Part,
  type Review,
  type ShowroomSettings,
  type StoreTab,
} from '../types';
import {
  bn,
  submitPendingReview,
  submitPublicBooking,
  submitPublicInquiry,
} from '../services/showroomDb';
import {Modal} from './Modal';

interface StorefrontProps {
  activeTab: StoreTab;
  onSelectTab: (tab: StoreTab) => void;
  bikes: Bike[];
  parts: Part[];
  camps: Camp[];
  banners: Banner[];
  galleryPhotos: GalleryPhoto[];
  reviews: Review[];
  settings: ShowroomSettings;
  selectedBikeFromHeader: Bike | null;
  onClearHeaderBike: () => void;
  onToast: (msg: string) => void;
}

function formatBrtaLine(text: string): ReactNode {
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/g);
  return parts.map((segment, index) => {
    if (/^https?:\/\//.test(segment)) {
      return (
        <a
          key={index}
          href={segment}
          target="_blank"
          rel="noopener noreferrer"
          style={{color: 'var(--ac)'}}
        >
          {segment}
        </a>
      );
    }
    return segment;
  });
}

function BikePriceDisplay({
  bike,
  detail,
}: {
  bike: Bike;
  detail?: boolean;
}) {
  const hasOffer = Boolean(bike.oldPrice && bike.oldPrice > bike.price);
  if (!hasOffer || !bike.oldPrice) {
    return (
      <div className="pr" style={detail ? {margin: '6px 0'} : undefined}>
        ৳ {bn(bike.price)}
      </div>
    );
  }
  const discount = bike.oldPrice - bike.price;
  return (
    <div className="pr-box" style={detail ? {margin: '8px 0'} : undefined}>
      <div className="pr-old-row">
        <span className="pr-old">
          আগের দাম: <s>৳ {bn(bike.oldPrice)}</s>
        </span>
        <span className="pr-save">🏷️ ৳ {bn(discount)} ছাড়</span>
      </div>
      <div className="pr">
        <span className="pr-cur-label">
          {detail ? 'বর্তমান দাম (অফার মূল্য):' : 'বর্তমান দাম:'}
        </span>{' '}
        ৳ {bn(bike.price)}
      </div>
    </div>
  );
}

export function Storefront({
  activeTab,
  onSelectTab,
  bikes,
  parts,
  camps,
  banners,
  galleryPhotos,
  reviews,
  settings,
  selectedBikeFromHeader,
  onClearHeaderBike,
  onToast,
}: StorefrontProps) {
  // Motorcycle filters (model = Main Category, name = Sub Category)
  const [searchQ, setSearchQ] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');

  // Spare parts filter
  const [partSearchQ, setPartSearchQ] = useState('');

  // Photo Gallery filter & lightbox
  const [galleryFilter, setGalleryFilter] = useState<
    'all' | 'showroom' | 'bikes' | 'events'
  >('all');
  const [galleryLightboxIdx, setGalleryLightboxIdx] = useState<number | null>(
    null,
  );

  // Banner slider
  const activeBanners = useMemo(
    () =>
      banners
        .filter(
          (b) => b.active !== false && b.image && b.bikeId !== '__gallery__',
        )
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [banners],
  );
  const [bannerIdx, setBannerIdx] = useState(0);

  useEffect(() => {
    setBannerIdx(0);
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % activeBanners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  // Modals
  const [detailBike, setDetailBike] = useState<Bike | null>(null);
  const [detailImg, setDetailImg] = useState<string>('');
  const [showEmi, setShowEmi] = useState(false);
  const [emiBorrow, setEmiBorrow] = useState(0);
  const [emiMonths, setEmiMonths] = useState(6);

  const [bookBike, setBookBike] = useState<Bike | null>(null);
  const [testRideBike, setTestRideBike] = useState<Bike | null>(null);
  const [detailPart, setDetailPart] = useState<Part | null>(null);
  const [orderPart, setOrderPart] = useState<Part | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [bookingDone, setBookingDone] = useState<{no: string; msg: string} | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  const emiConfig = useMemo(() => {
    const num = (v: unknown, d: number) => {
      const parsed = parseFloat(String(v ?? ''));
      return Number.isNaN(parsed) ? d : parsed;
    };
    return {
      on: settings.emiOn !== '0',
      max: num(settings.crMax, 60000),
      months: Math.max(1, Math.round(num(settings.crMonths, 6))),
      rate: num(settings.crRate, 2),
      free: Math.max(0, Math.round(num(settings.crFree, 1))),
      note: settings.emiNote || '',
    };
  }, [settings]);

  const openBikeDetail = (bike: Bike) => {
    const gallery =
      bike.gallery && bike.gallery.length > 0
        ? bike.gallery
        : bike.image
          ? [bike.image]
          : [PH];
    setDetailBike(bike);
    setDetailImg(gallery[0] || PH);
    setShowEmi(false);
    const cap = Math.min(emiConfig.max, bike.price || 0);
    setEmiBorrow(cap);
    setEmiMonths(emiConfig.months);
  };

  useEffect(() => {
    if (selectedBikeFromHeader) {
      openBikeDetail(selectedBikeFromHeader);
      onClearHeaderBike();
    }
  }, [selectedBikeFromHeader]);

  const models = useMemo(
    () =>
      [...new Set(bikes.map((b) => b.model).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [bikes],
  );

  const subMotorcycles = useMemo(
    () =>
      [
        ...new Set(
          bikes
            .filter((b) => (!modelFilter || b.model === modelFilter) && b.name)
            .map((b) => b.name),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [bikes, modelFilter],
  );

  const filteredBikes = useMemo(() => {
    const q = searchQ.toLowerCase();
    return bikes.filter(
      (x) =>
        (!modelFilter || x.model === modelFilter) &&
        (!nameFilter || x.name === nameFilter) &&
        (!q ||
          `${x.name || ''} ${x.model || ''} ${x.brand || ''}`
            .toLowerCase()
            .includes(q)),
    );
  }, [bikes, modelFilter, nameFilter, searchQ]);

  const filteredParts = useMemo(() => {
    const q = partSearchQ.toLowerCase();
    return parts.filter(
      (p) =>
        !q ||
        `${p.name || ''} ${p.code || ''} ${p.model || ''}`
          .toLowerCase()
          .includes(q),
    );
  }, [parts, partSearchQ]);

  const sortedCamps = useMemo(
    () =>
      [...camps].sort((a, b) => String(a.date).localeCompare(String(b.date))),
    [camps],
  );

  const sortedReviews = useMemo(
    () =>
      [...reviews].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [reviews],
  );

  const brtaDoc = settings.brta && Array.isArray(settings.brta.secs) ? settings.brta : BR0;

  const handleBookBikeSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!bookBike || submitting) return;
    const fd = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      const no = await submitPublicBooking({
        type: 'bike',
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        address: String(fd.get('address') || ''),
        note: String(fd.get('note') || ''),
        bikeId: bookBike.id,
        bikeName: bookBike.name || bookBike.model,
        price: bookBike.price,
        trx: String(fd.get('trx') || ''),
        sender: String(fd.get('sender') || ''),
        paid: Number(fd.get('paid') || 0),
      });
      setBookBike(null);
      setBookingDone({
        no,
        msg: 'পেমেন্ট যাচাই করে অ্যাডমিন কনফার্ম করলে বুকিং নিশ্চিত হবে।',
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_TRX') {
        onToast('এই ট্রানজেকশন নাম্বার আগেই ব্যবহার করা হয়েছে');
      } else if (err instanceof Error && err.message === 'INVALID_TRX') {
        onToast('বৈধ ট্রানজেকশন নাম্বার (কমপক্ষে ৩ অক্ষর) দিন');
      } else {
        onToast('বুকিং জমা দিতে সমস্যা হয়েছে');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOrderPartSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!orderPart || submitting) return;
    const fd = new FormData(e.currentTarget);
    const qty = Math.max(1, Number(fd.get('qty') || 1));
    setSubmitting(true);
    try {
      const no = await submitPublicBooking({
        type: 'part',
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        address: String(fd.get('address') || ''),
        bikeName: `${orderPart.name} × ${qty}`,
        price: (orderPart.price || 0) * qty,
        trx: String(fd.get('trx') || ''),
        sender: String(fd.get('sender') || ''),
        paid: Number(fd.get('paid') || 0),
        note: `${orderPart.code ? `কোড: ${orderPart.code} | ` : ''}গাড়ি: ${orderPart.model}`,
      });
      setOrderPart(null);
      setBookingDone({
        no,
        msg: 'পেমেন্ট যাচাই করে অ্যাডমিন কনফার্ম করলে অর্ডার সম্পন্ন হবে।',
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_TRX') {
        onToast('এই ট্রানজেকশন নাম্বার আগেই ব্যবহার করা হয়েছে');
      } else if (err instanceof Error && err.message === 'INVALID_TRX') {
        onToast('বৈধ ট্রানজেকশন নাম্বার (কমপক্ষে ৩ অক্ষর) দিন');
      } else {
        onToast('অর্ডার জমা দিতে সমস্যা হয়েছে');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePartRequestSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    try {
      await submitPublicBooking({
        type: 'part',
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        bikeName: `পার্টস অনুরোধ: ${String(fd.get('part') || '')}`,
        note: `গাড়ি: ${String(fd.get('model') || '')}${
          fd.get('note') ? ` | ${String(fd.get('note'))}` : ''
        }`,
        generateNo: false,
      });
      form.reset();
      onToast('আপনার অনুরোধ পাঠানো হয়েছে।');
    } catch {
      onToast('অনুরোধ পাঠানো যায়নি');
    } finally {
      setSubmitting(false);
    }
  };

  const handleServiceBookingSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const model = String(fd.get('model') || '');
    const reg = String(fd.get('reg') || '');
    const stype = String(fd.get('stype') || '');
    const date = String(fd.get('date') || '');
    const note = String(fd.get('note') || '');
    setSubmitting(true);
    try {
      const no = await submitPublicBooking({
        type: 'service',
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        bikeName: model + (reg ? ` (${reg})` : ''),
        note: `${stype} | তারিখ: ${date}${note ? ` | ${note}` : ''}`,
      });
      form.reset();
      setBookingDone({no, msg: 'সার্ভিস বুকিং গ্রহণ করা হয়েছে।'});
    } catch {
      onToast('সার্ভিস বুকিং ব্যর্থ হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInquirySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    try {
      await submitPublicInquiry({
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        msg: String(fd.get('msg') || ''),
      });
      form.reset();
      onToast('আপনার ইনকোয়ারি পাঠানো হয়েছে।');
    } catch {
      onToast('ইনকোয়ারি পাঠানো যায়নি');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestRideSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!testRideBike || submitting) return;
    const fd = new FormData(e.currentTarget);
    const date = String(fd.get('date') || '');
    setSubmitting(true);
    try {
      await submitPublicInquiry({
        name: String(fd.get('name') || ''),
        phone: String(fd.get('phone') || ''),
        msg: `🏍️ টেস্ট রাইড অনুরোধ — ${testRideBike.name || testRideBike.model}${
          date ? ` — পছন্দের তারিখ: ${date}` : ''
        }`,
      });
      setTestRideBike(null);
      onToast('টেস্ট রাইডের অনুরোধ পাঠানো হয়েছে। আমরা যোগাযোগ করব।');
    } catch {
      onToast('অনুরোধ পাঠানো যায়নি');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const fd = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      await submitPendingReview({
        name: String(fd.get('name') || ''),
        text: String(fd.get('text') || ''),
        rating: Number(fd.get('rating') || 5),
      });
      setShowReviewModal(false);
      onToast('ধন্যবাদ! যাচাইয়ের পর আপনার মতামত দেখানো হবে।');
    } catch {
      onToast('মতামত পাঠানো যায়নি');
    } finally {
      setSubmitting(false);
    }
  };

  const detailGallery = useMemo(() => {
    if (!detailBike) return [];
    if (detailBike.gallery && detailBike.gallery.length > 0) {
      return detailBike.gallery;
    }
    return detailBike.image ? [detailBike.image] : [];
  }, [detailBike]);

  const detailFeatures = useMemo(
    () => (detailBike?.features || '').split('\n').filter(Boolean),
    [detailBike],
  );

  const allGalleryItems = useMemo(() => {
    const items: Array<{
      id: string;
      image: string;
      title: string;
      caption?: string;
      category: 'showroom' | 'bikes' | 'events';
    }> = [];
    const seen = new Set<string>();

    for (const g of [...galleryPhotos].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    )) {
      if (!g.image) continue;
      items.push({
        id: `gal-${g.id}`,
        image: g.image,
        title: g.title || 'শোরুম গ্যালারি',
        caption: g.caption,
        category: 'showroom',
      });
    }

    for (const b of bikes) {
      const imgs =
        b.gallery && b.gallery.length > 0
          ? b.gallery
          : b.image
            ? [b.image]
            : [];
      imgs.forEach((img, idx) => {
        if (!img || seen.has(img)) return;
        seen.add(img);
        items.push({
          id: `bike-${b.id}-${idx}`,
          image: img,
          title: b.name || b.model,
          caption:
            b.model +
            (b.brand && b.brand !== b.model ? ` · ${b.brand}` : ''),
          category: 'bikes',
        });
      });
    }

    for (const bnItem of activeBanners) {
      if (!bnItem.image || seen.has(bnItem.image)) continue;
      seen.add(bnItem.image);
      items.push({
        id: `banner-${bnItem.id}`,
        image: bnItem.image,
        title: bnItem.title || 'ব্যানার ও অফার',
        caption: bnItem.caption,
        category: 'events',
      });
    }

    for (const c of camps) {
      if (!c.banner || seen.has(c.banner)) continue;
      seen.add(c.banner);
      items.push({
        id: `camp-${c.id}`,
        image: c.banner,
        title: c.title,
        caption: `${c.date}${c.location ? ` · ${c.location}` : ''}`,
        category: 'events',
      });
    }

    return items;
  }, [galleryPhotos, bikes, activeBanners, camps]);

  const filteredGalleryItems = useMemo(
    () =>
      galleryFilter === 'all'
        ? allGalleryItems
        : allGalleryItems.filter((item) => item.category === galleryFilter),
    [allGalleryItems, galleryFilter],
  );

  const activeLightboxItem =
    galleryLightboxIdx !== null
      ? filteredGalleryItems[galleryLightboxIdx] || null
      : null;

  const bKashNumber = (settings.bkash || '').trim();

  return (
    <>
      <div className="w">
        <div className="tabs" style={{marginBottom: 0}}>
          {(Object.keys(SEC) as StoreTab[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`btn o ${k === activeTab ? 'on' : ''}`}
              onClick={() => onSelectTab(k)}
            >
              {SEC[k][0]} {SEC[k][1]}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'motorcycle' ? (
        <div>
          {activeBanners.length > 0 ? (
            <div className="w" style={{paddingTop: 14}}>
              <div className="bn">
                {activeBanners.map((b, i) => (
                  <div
                    key={b.id}
                    className={`sl ${i === bannerIdx ? 'on' : ''}`}
                    onClick={() => {
                      const linked = b.bikeId
                        ? bikes.find((x) => x.id === b.bikeId)
                        : undefined;
                      if (linked) {
                        openBikeDetail(linked);
                      } else {
                        setZoomImage(b.image);
                      }
                    }}
                  >
                    <img src={b.image} alt={b.title || ''} />
                    {b.title || b.caption || b.bikeId ? (
                      <div className="cp">
                        {b.title ? <b>{b.title}</b> : null}
                        {b.caption ? <span>{b.caption}</span> : null}
                        {b.bikeId && bikes.some((x) => x.id === b.bikeId) ? (
                          <>
                            <br />
                            <i>বিস্তারিত দেখুন →</i>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))}
                {activeBanners.length > 1 ? (
                  <div className="dts">
                    {activeBanners.map((b, i) => (
                      <span
                        key={b.id}
                        className={`dt ${i === bannerIdx ? 'on' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerIdx(i);
                        }}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="w hero">
            <h1>
              {settings.tagline || 'আপনার স্বপ্নের মোটরসাইকেল এখানেই'}
            </h1>
            <p>সেরা দামে নতুন মোটরসাইকেল দেখুন ও অনলাইনে বুকিং দিন।</p>
            <p className="hh">
              <span
                className="chip"
                style={{
                  fontWeight: 700,
                  color: 'var(--ac)',
                  fontSize: 15,
                  letterSpacing: 0.5,
                }}
              >
                🌍 100 COUNTRY LOVED
              </span>
            </p>
            <div className="fl">
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="বাইকের নাম খুঁজুন..."
              />
              <select
                value={modelFilter}
                onChange={(e) => {
                  setModelFilter(e.target.value);
                  setNameFilter('');
                }}
              >
                <option value="">সব মডেল</option>
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
              >
                <option value="">সব মোটরসাইকেল</option>
                {subMotorcycles.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="w" id="bikes">
            <div className="grid">
              {filteredBikes.length > 0 ? (
                filteredBikes.map((x) => (
                  <div className="cd" key={x.id}>
                    <img
                      src={x.image || PH}
                      alt={x.name}
                      onClick={() => openBikeDetail(x)}
                    />
                    <div className="cb">
                      <span className="br">
                        {x.model}
                        {x.brand && x.brand !== x.model ? ` · ${x.brand}` : ''}
                      </span>
                      <h3>{x.name || x.model}</h3>
                      <BikePriceDisplay bike={x} />
                      <div>
                        <span className={`tag ${x.stock === 'no' ? 'no' : 'ok'}`}>
                          {x.stock === 'no' ? 'স্টক শেষ' : 'স্টকে আছে'}
                        </span>
                        {x.hl === '1' ? (
                          <>
                            {' '}
                            <span
                              className="tag"
                              style={{background: '#e11d48', color: '#fff'}}
                            >
                              🔥 নতুন
                            </span>
                          </>
                        ) : null}
                      </div>
                      <div className="row">
                        <button
                          type="button"
                          className="btn o"
                          onClick={() => openBikeDetail(x)}
                        >
                          বিস্তারিত
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={x.stock === 'no'}
                          style={x.stock === 'no' ? {opacity: 0.5} : undefined}
                          onClick={() => setBookBike(x)}
                        >
                          বুক করুন
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="em">এখনো কোনো মোটরসাইকেল যোগ করা হয়নি।</div>
              )}
            </div>
          </div>

          <div className="w" style={{paddingBottom: 30}}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <h2 style={{margin: 0, flex: 1}}>⭐ গ্রাহকদের মতামত</h2>
              <button
                type="button"
                className="btn"
                onClick={() => setShowReviewModal(true)}
              >
                ✍️ আপনার মতামত দিন
              </button>
            </div>
            {sortedReviews.length > 0 ? (
              <div className="grid">
                {sortedReviews.map((r) => (
                  <div className="cd" key={r.id}>
                    <div className="cb">
                      <div style={{color: '#f5a524', fontSize: 18}}>
                        {'★'.repeat(r.rating || 5)}
                        {'☆'.repeat(5 - (r.rating || 5))}
                      </div>
                      <p style={{margin: '4px 0'}}>{r.text}</p>
                      <b>— {r.name}</b>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="br">
                এখনো কোনো মতামত নেই। আপনিই প্রথম মতামত দিন!
              </p>
            )}
          </div>

          <section className="c" id="contact">
            <div className="w two">
              <div>
                <h2 style={{marginTop: 0}}>যোগাযোগ করুন</h2>
                <p>
                  যেকোনো প্রশ্নে বা মূল্যের তথ্যের জন্য ফর্মটি পূরণ করুন, আমরা
                  দ্রুত যোগাযোগ করব।
                </p>
                {settings.address ? (
                  <p>
                    📍 {settings.address} —{' '}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        settings.address,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{color: 'var(--ac)'}}
                    >
                      ম্যাপে দেখুন
                    </a>
                  </p>
                ) : null}
                {settings.hours ? <p>🕒 {settings.hours}</p> : null}
                {settings.phone ? (
                  <p>
                    📞{' '}
                    <a
                      href={`tel:${settings.phone}`}
                      style={{color: 'var(--ac)'}}
                    >
                      {settings.phone}
                    </a>
                  </p>
                ) : null}
              </div>
              <form className="sr-form" onSubmit={handleInquirySubmit}>
                <input name="name" placeholder="আপনার নাম" required />
                <input name="phone" placeholder="মোবাইল নম্বর" required />
                <textarea
                  name="msg"
                  rows={4}
                  placeholder="আপনার প্রশ্ন বা বার্তা"
                  required
                />
                <button className="btn" disabled={submitting}>
                  ইনকোয়ারি পাঠান
                </button>
              </form>
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === 'parts' ? (
        <div className="w" style={{paddingBottom: 40}}>
          <h2>স্পেয়ার পার্টস</h2>
          <input
            value={partSearchQ}
            onChange={(e) => setPartSearchQ(e.target.value)}
            placeholder="পার্টসের নাম বা বাইকের মডেল খুঁজুন..."
          />
          <div className="grid">
            {filteredParts.length > 0 ? (
              filteredParts.map((p) => (
                <div className="cd" key={p.id}>
                  <img
                    src={p.image || PH}
                    alt={p.name}
                    onClick={() => setDetailPart(p)}
                  />
                  <div className="cb">
                    <h3>{p.name}</h3>
                    {p.code ? (
                      <>
                        <span className="br">কোড: {p.code}</span>
                        <br />
                      </>
                    ) : null}
                    <span className="br">গাড়ি: {p.model}</span>
                    <div className="pr">৳ {bn(p.price)}</div>
                    <div>
                      <span className={`tag ${p.stock === 'no' ? 'no' : 'ok'}`}>
                        {p.stock === 'no' ? 'স্টকে নেই' : 'স্টকে আছে'}
                      </span>
                    </div>
                    <div className="row">
                      <button
                        type="button"
                        className="btn o"
                        onClick={() => setDetailPart(p)}
                      >
                        বিস্তারিত
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setOrderPart(p);
                          setOrderQty(1);
                        }}
                      >
                        বুক করুন
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="em">কোনো পার্টস পাওয়া যায়নি।</div>
            )}
          </div>

          <div className="pn">
            <h3 style={{marginTop: 0}}>
              প্রয়োজনীয় পার্টস পাচ্ছেন না? আমাদের জানান
            </h3>
            <form className="sr-form" onSubmit={handlePartRequestSubmit}>
              <div className="ft">
                <input name="name" placeholder="আপনার নাম" required />
                <input name="phone" placeholder="মোবাইল নম্বর" required />
                <input name="part" placeholder="পার্টসের নাম" required />
                <input
                  name="model"
                  placeholder="কোন বাইকের (মডেল)"
                  required
                />
              </div>
              <textarea
                name="note"
                rows={2}
                placeholder="অতিরিক্ত তথ্য (ঐচ্ছিক)"
              />
              <button className="btn" disabled={submitting}>
                পার্টস অনুরোধ পাঠান
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {activeTab === 'service' ? (
        <div className="w" style={{paddingBottom: 40}}>
          <h2>মোটরসাইকেল সার্ভিসিং</h2>
          <div className="two">
            <div className="pn">
              <h3 style={{marginTop: 0}}>🔧 কখন সার্ভিস করাবেন</h3>
              <div className="pl">{settings.serviceInfo || SI0}</div>
            </div>
            <div className="pn">
              <h3 style={{marginTop: 0}}>🛡️ ওয়ারেন্টি</h3>
              <div className="pl">{settings.warrantyInfo || WI0}</div>
            </div>
          </div>

          <h3>📍 সার্ভিস ক্যাম্প</h3>
          {sortedCamps.length > 0 ? (
            sortedCamps.map((c) => (
              <div className="pn" key={c.id}>
                {c.banner ? (
                  <img
                    src={c.banner}
                    alt={c.title}
                    onClick={() => setZoomImage(c.banner!)}
                    style={{
                      width: '100%',
                      maxHeight: 320,
                      objectFit: 'cover',
                      borderRadius: 10,
                      marginBottom: 10,
                      cursor: 'pointer',
                    }}
                  />
                ) : null}
                <b>{c.title}</b> · {c.date}
                <br />
                📍 {c.location}
                {c.note ? <div className="pl br">{c.note}</div> : null}
              </div>
            ))
          ) : (
            <p className="br">বর্তমানে কোনো সার্ভিস ক্যাম্প নেই।</p>
          )}

          <div className="pn">
            <h3 style={{marginTop: 0}}>সার্ভিসিং বুক করুন</h3>
            <form className="sr-form" onSubmit={handleServiceBookingSubmit}>
              <div className="ft">
                <input name="name" placeholder="আপনার নাম" required />
                <input name="phone" placeholder="মোবাইল নম্বর" required />
                <input name="model" placeholder="বাইকের মডেল" required />
                <input
                  name="reg"
                  placeholder="রেজিস্ট্রেশন নম্বর (থাকলে)"
                />
                <select name="stype">
                  <option>রেগুলার সার্ভিস</option>
                  <option>ফ্রি সার্ভিস</option>
                  <option>মেরামত</option>
                  <option>ওয়ারেন্টি ক্লেইম</option>
                </select>
                <input name="date" type="date" required />
              </div>
              <textarea
                name="note"
                rows={2}
                placeholder="সমস্যা বা নোট (ঐচ্ছিক)"
              />
              <button className="btn" disabled={submitting}>
                সার্ভিস বুক করুন
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {activeTab === 'brta' ? (
        <div className="w" style={{paddingBottom: 40}}>
          <h2>{brtaDoc.title || ''}</h2>
          {brtaDoc.secs.length > 0 ? (
            brtaDoc.secs.map((sec, idx) => (
              <details key={idx} open={idx === 0}>
                <summary>{sec.t}</summary>
                <ol>
                  {(sec.items || []).map((item, j) => (
                    <li key={j}>{formatBrtaLine(item)}</li>
                  ))}
                </ol>
              </details>
            ))
          ) : (
            <p className="br">কোনো তথ্য নেই।</p>
          )}
          {brtaDoc.note ? <p className="br">{brtaDoc.note}</p> : null}
        </div>
      ) : null}

      {activeTab === 'gallery' ? (
        <div className="w" style={{paddingBottom: 40}}>
          <h2>🖼️ ফটো গ্যালারি</h2>
          <div className="tabs" style={{marginTop: 8}}>
            {(
              [
                ['all', 'সব ছবি'],
                ['showroom', 'শোরুম গ্যালারি'],
                ['bikes', 'মোটরসাইকেল'],
                ['events', 'ব্যানার ও ক্যাম্প'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn o s ${galleryFilter === key ? 'on' : ''}`}
                onClick={() => {
                  setGalleryFilter(key);
                  setGalleryLightboxIdx(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredGalleryItems.length > 0 ? (
            <div className="gallery-grid">
              {filteredGalleryItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="gallery-card"
                  onClick={() => setGalleryLightboxIdx(idx)}
                >
                  <img src={item.image} alt={item.title} loading="lazy" />
                  <div className="gallery-meta">
                    <b style={{fontSize: 15}}>{item.title}</b>
                    {item.caption ? (
                      <span className="br">{item.caption}</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="em">গ্যালারিতে এখনো কোনো ছবি যোগ করা হয়নি।</div>
          )}
        </div>
      ) : null}

      {/* Bike Detail Modal */}
      <Modal open={!!detailBike} onClose={() => setDetailBike(null)}>
        {detailBike ? (
          <>
            <img className="md-hero" src={detailImg || PH} alt="" />
            {detailGallery.length > 1 ? (
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                  margin: '-2px 0 10px',
                }}
              >
                {detailGallery.map((u, idx) => (
                  <img
                    key={idx}
                    src={u}
                    alt=""
                    onClick={() => setDetailImg(u)}
                    style={{
                      width: 64,
                      height: 48,
                      objectFit: 'cover',
                      borderRadius: 6,
                      margin: 0,
                      cursor: 'pointer',
                      border: '1px solid var(--bd)',
                    }}
                  />
                ))}
              </div>
            ) : null}

            <h2 style={{margin: 0}}>
              {detailBike.name || detailBike.model}
            </h2>
            <div className="br">
              {detailBike.model}
              {detailBike.brand && detailBike.brand !== detailBike.model
                ? ` · ${detailBike.brand}`
                : ''}
            </div>
            <BikePriceDisplay bike={detailBike} detail />
            <div>
              {detailBike.cc ? (
                <span className="chip">ইঞ্জিন: {detailBike.cc} CC</span>
              ) : null}
              {detailBike.mileage ? (
                <span className="chip">
                  মাইলেজ: {detailBike.mileage} কিমি/লিটার
                </span>
              ) : null}
              {detailBike.color ? (
                <span className="chip">রং: {detailBike.color}</span>
              ) : null}
            </div>

            {detailFeatures.length > 0 ? (
              <>
                <h4>ফিচারসমূহ</h4>
                <ul>
                  {detailFeatures.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </>
            ) : null}

            {showEmi ? (
              <div className="pn" style={{margin: '10px 0'}}>
                <b>💰 বাকি ও কিস্তি ক্যালকুলেটর</b>
                {(() => {
                  const p = detailBike.price || 0;
                  const cap = Math.min(emiConfig.max, p);
                  const b = Math.min(cap, Math.max(0, Math.round(emiBorrow)));
                  const n = emiMonths;
                  const pm = Math.round((b * emiConfig.rate) / 100);
                  const it = n <= emiConfig.free ? 0 : pm * n;
                  const tot = b + it;
                  const mo = Math.ceil(tot / n);
                  return (
                    <>
                      <label>
                        বাকি নিতে চান (৳) — সর্বোচ্চ ৳ {bn(cap)}
                        <input
                          type="number"
                          min={0}
                          max={cap}
                          value={b}
                          onChange={(e) => {
                            const val = Math.round(Number(e.target.value) || 0);
                            setEmiBorrow(Math.min(cap, Math.max(0, val)));
                          }}
                        />
                      </label>
                      <label>
                        কত মাসে শোধ করবেন
                        <select
                          value={emiMonths}
                          onChange={(e) => setEmiMonths(Number(e.target.value))}
                        >
                          {Array.from({length: emiConfig.months}, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1} মাস
                            </option>
                          ))}
                        </select>
                      </label>
                      <div style={{margin: '8px 0'}}>
                        এখন পরিশোধ (ডাউন পেমেন্ট): <b>৳ {bn(p - b)}</b>
                        <br />
                        বাকির পরিমাণ: ৳ {bn(b)}
                        <br />
                        ব্যাংক ইন্টারেস্ট:{' '}
                        {it
                          ? `৳ ${bn(pm)} × ${n} মাস = ৳ ${bn(it)}`
                          : 'নেই (সময়মতো শোধ করলে)'}
                        <br />
                        মোট বাকি পরিশোধ: ৳ {bn(tot)}
                        <br />
                        মাসিক কিস্তি:{' '}
                        <b style={{color: 'var(--ac)', fontSize: 20}}>
                          ৳ {bn(mo)}
                        </b>{' '}
                        × {n} মাস
                        <br />
                        বাইকের মোট খরচ: ৳ {bn(p + it)}
                      </div>
                      <div className="br">
                        {emiConfig.note ||
                          `${emiConfig.free} মাসের মধ্যে শোধ করলে শুধু মূল বাকি দিতে হবে। এর বেশি সময় নিলে প্রতি মাসে বাকির ${emiConfig.rate}% ব্যাংক ইন্টারেস্ট যোগ হবে — যত মাস সময় নেবেন তত মাস, মাঝে কিছু টাকা শোধ করলেও। সর্বোচ্চ ${emiConfig.months} মাস সময় পাবেন।`}
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : null}

            <div className="row" style={{flexWrap: 'wrap'}}>
              {emiConfig.on ? (
                <button
                  type="button"
                  className="btn o s"
                  onClick={() => setShowEmi((v) => !v)}
                >
                  💰 কিস্তি হিসাব
                </button>
              ) : null}
              {settings.trOn !== '0' ? (
                <button
                  type="button"
                  className="btn o s"
                  onClick={() => {
                    const target = detailBike;
                    setDetailBike(null);
                    setTestRideBike(target);
                  }}
                >
                  🏍️ টেস্ট রাইড
                </button>
              ) : null}
              <a
                className="btn o s"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${detailBike.name || detailBike.model} — ${
                    detailBike.oldPrice && detailBike.oldPrice > detailBike.price
                      ? `বর্তমান দাম: ৳ ${bn(detailBike.price)} (আগের দাম: ৳ ${bn(
                          detailBike.oldPrice,
                        )})`
                      : `৳ ${bn(detailBike.price)}`
                  }\n${window.location.href.split('#')[0]}`,
                )}`}
              >
                📤 শেয়ার
              </a>
            </div>
            <div className="row">
              <button
                type="button"
                className="btn o"
                onClick={() => setDetailBike(null)}
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                className="btn"
                disabled={detailBike.stock === 'no'}
                onClick={() => {
                  const target = detailBike;
                  setDetailBike(null);
                  setBookBike(target);
                }}
              >
                বুক করুন
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Book Bike Modal */}
      <Modal open={!!bookBike} onClose={() => setBookBike(null)}>
        {bookBike ? (
          <>
            <h3 style={{marginTop: 0}}>
              বুকিং: {bookBike.name || bookBike.model} — ৳ {bn(bookBike.price)}
            </h3>
            <form className="sr-form" onSubmit={handleBookBikeSubmit}>
              <input name="name" placeholder="আপনার নাম" required />
              <input name="phone" placeholder="মোবাইল নম্বর" required />
              <input name="address" placeholder="ঠিকানা" required />
              <textarea
                name="note"
                rows={2}
                placeholder="অতিরিক্ত নোট (ঐচ্ছিক)"
              />
              <div className="pn" style={{margin: '10px 0'}}>
                {bookBike.oldPrice && bookBike.oldPrice > bookBike.price ? (
                  <>
                    <span className="pr-old">
                      আগের দাম: <s>৳ {bn(bookBike.oldPrice)}</s>
                    </span>{' '}
                    <span className="pr-save">
                      🏷️ ৳ {bn(bookBike.oldPrice - bookBike.price)} ছাড়
                    </span>
                    <br />
                    <b>বর্তমান দাম: ৳ {bn(bookBike.price)}</b>
                  </>
                ) : (
                  <b>বাইকের দাম: ৳ {bn(bookBike.price)}</b>
                )}
                <br />
                {bKashNumber ? (
                  <>
                    নিচের <b>বিকাশ নাম্বারে</b> টাকা সেন্ড মানি/পেমেন্ট করুন:
                    <div
                      style={{
                        fontSize: 22,
                        fontWeight: 700,
                        color: 'var(--ac)',
                        margin: '6px 0',
                      }}
                    >
                      📱 {bKashNumber}
                    </div>
                    {settings.bkashType || ''}
                  </>
                ) : (
                  <span className="br">
                    বিকাশ নাম্বার এখনো সেট করা হয়নি। অনুগ্রহ করে ফোনে যোগাযোগ
                    করুন।
                  </span>
                )}
              </div>
              <p className="br" style={{margin: '4px 0'}}>
                টাকা পাঠানোর পর নিচের তথ্য দিন:
              </p>
              <input
                name="trx"
                placeholder="ট্রানজেকশন নাম্বার (TrxID)"
                required
              />
              <input
                name="sender"
                placeholder="যে মোবাইল নাম্বার থেকে টাকা পাঠিয়েছেন"
                required
              />
              <input
                name="paid"
                type="number"
                min={1}
                placeholder="কত টাকা পাঠিয়েছেন"
                required
              />
              <div className="row">
                <button
                  type="button"
                  className="btn o"
                  onClick={() => setBookBike(null)}
                >
                  বাতিল
                </button>
                <button className="btn" disabled={submitting}>
                  বুকিং সাবমিট করুন
                </button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      {/* Spare Part Detail Modal */}
      <Modal open={!!detailPart} onClose={() => setDetailPart(null)}>
        {detailPart ? (
          <>
            <img
              className="md-hero"
              src={detailPart.image || PH}
              alt={detailPart.name}
            />
            <h2 style={{margin: 0}}>{detailPart.name}</h2>
            <div className="pr" style={{margin: '6px 0'}}>
              ৳ {bn(detailPart.price)}
            </div>
            <div>
              <span
                className={`tag ${detailPart.stock === 'no' ? 'no' : 'ok'}`}
              >
                {detailPart.stock === 'no' ? 'স্টকে নেই' : 'স্টকে আছে'}
              </span>
            </div>
            <div style={{margin: '10px 0'}}>
              {detailPart.code ? (
                <span className="chip">কোড: {detailPart.code}</span>
              ) : null}
              {detailPart.model ? (
                <span className="chip">গাড়ি: {detailPart.model}</span>
              ) : null}
            </div>
            {detailPart.desc ? (
              <>
                <h4 style={{margin: '8px 0 4px'}}>বিস্তারিত</h4>
                <p style={{margin: 0, whiteSpace: 'pre-line'}}>
                  {detailPart.desc}
                </p>
              </>
            ) : null}
            <div className="row">
              <button
                type="button"
                className="btn o"
                onClick={() => setDetailPart(null)}
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const target = detailPart;
                  setDetailPart(null);
                  setOrderPart(target);
                  setOrderQty(1);
                }}
              >
                বুক করুন
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Spare Part Order Modal */}
      <Modal open={!!orderPart} onClose={() => setOrderPart(null)}>
        {orderPart ? (
          <>
            <h3 style={{marginTop: 0}}>
              বুকিং: {orderPart.name} — ৳ {bn(orderPart.price)}
            </h3>
            <form className="sr-form" onSubmit={handleOrderPartSubmit}>
              <input name="name" placeholder="আপনার নাম" required />
              <input name="phone" placeholder="মোবাইল নম্বর" required />
              <input name="address" placeholder="ঠিকানা" required />
              <label>
                পরিমাণ
                <input
                  name="qty"
                  type="number"
                  min={1}
                  value={orderQty}
                  onChange={(e) =>
                    setOrderQty(Math.max(1, Number(e.target.value) || 1))
                  }
                  required
                />
              </label>
              <div className="pn" style={{margin: '10px 0'}}>
                <b>মোট: ৳ {bn((orderPart.price || 0) * orderQty)}</b>
                <br />
                {bKashNumber ? (
                  <>
                    নিচের <b>বিকাশ নাম্বারে</b> টাকা সেন্ড মানি/পেমেন্ট করুন:
                    <div
                      style={{
                        fontSize: 22,
                        fontWeight: 700,
                        color: 'var(--ac)',
                        margin: '6px 0',
                      }}
                    >
                      📱 {bKashNumber}
                    </div>
                    {settings.bkashType || ''}
                  </>
                ) : (
                  <span className="br">
                    বিকাশ নাম্বার এখনো সেট করা হয়নি। অনুগ্রহ করে ফোনে যোগাযোগ
                    করুন।
                  </span>
                )}
              </div>
              <p className="br" style={{margin: '4px 0'}}>
                টাকা পাঠানোর পর নিচের তথ্য দিন:
              </p>
              <input
                name="trx"
                placeholder="ট্রানজেকশন নাম্বার (TrxID)"
                required
              />
              <input
                name="sender"
                placeholder="যে মোবাইল নাম্বার থেকে টাকা পাঠিয়েছেন"
                required
              />
              <input
                name="paid"
                type="number"
                min={1}
                placeholder="কত টাকা পাঠিয়েছেন"
                required
              />
              <div className="row">
                <button
                  type="button"
                  className="btn o"
                  onClick={() => setOrderPart(null)}
                >
                  বাতিল
                </button>
                <button className="btn" disabled={submitting}>
                  বুকিং সাবমিট করুন
                </button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      {/* Test Ride Modal */}
      <Modal open={!!testRideBike} onClose={() => setTestRideBike(null)}>
        {testRideBike ? (
          <>
            <h3 style={{marginTop: 0}}>
              🏍️ টেস্ট রাইড: {testRideBike.name || testRideBike.model}
            </h3>
            <form className="sr-form" onSubmit={handleTestRideSubmit}>
              <input name="name" placeholder="আপনার নাম" required />
              <input name="phone" placeholder="মোবাইল নম্বর" required />
              <label>
                পছন্দের তারিখ (ঐচ্ছিক)
                <input name="date" type="date" />
              </label>
              <div className="row">
                <button
                  type="button"
                  className="btn o"
                  onClick={() => setTestRideBike(null)}
                >
                  বাতিল
                </button>
                <button className="btn" disabled={submitting}>
                  অনুরোধ পাঠান
                </button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      {/* Submit Review Modal */}
      <Modal open={showReviewModal} onClose={() => setShowReviewModal(false)}>
        <h3 style={{marginTop: 0}}>✍️ আপনার মতামত দিন</h3>
        <form className="sr-form" onSubmit={handleReviewSubmit}>
          <input
            name="name"
            placeholder="আপনার নাম"
            maxLength={60}
            required
          />
          <label>
            রেটিং
            <select name="rating" defaultValue="5">
              <option value="5">★★★★★ (৫ — চমৎকার)</option>
              <option value="4">★★★★ (৪ — ভালো)</option>
              <option value="3">★★★ (৩ — মোটামুটি)</option>
              <option value="2">★★ (২)</option>
              <option value="1">★ (১)</option>
            </select>
          </label>
          <textarea
            name="text"
            rows={4}
            maxLength={500}
            placeholder="আপনার অভিজ্ঞতা লিখুন..."
            required
          />
          <div className="br">
            অ্যাডমিন যাচাই করার পর আপনার মতামত ওয়েবসাইটে দেখানো হবে।
          </div>
          <div className="row">
            <button
              type="button"
              className="btn o"
              onClick={() => setShowReviewModal(false)}
            >
              বাতিল
            </button>
            <button className="btn" disabled={submitting}>
              মতামত পাঠান
            </button>
          </div>
        </form>
      </Modal>

      {/* Zoom Banner Modal */}
      <Modal open={!!zoomImage} onClose={() => setZoomImage(null)}>
        {zoomImage ? (
          <>
            <img className="md-hero" src={zoomImage} alt="" />
            <div className="row">
              <button
                type="button"
                className="btn o"
                onClick={() => setZoomImage(null)}
              >
                বন্ধ করুন
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Gallery Lightbox Modal */}
      <Modal
        open={!!activeLightboxItem}
        onClose={() => setGalleryLightboxIdx(null)}
        wide
      >
        {activeLightboxItem && galleryLightboxIdx !== null ? (
          <>
            <img
              className="md-hero"
              src={activeLightboxItem.image}
              alt={activeLightboxItem.title}
              style={{maxHeight: '65vh', objectFit: 'contain'}}
            />
            <h3 style={{margin: '6px 0 2px'}}>{activeLightboxItem.title}</h3>
            {activeLightboxItem.caption ? (
              <p className="br" style={{margin: '0 0 10px'}}>
                {activeLightboxItem.caption}
              </p>
            ) : null}
            <div className="row" style={{flexWrap: 'wrap'}}>
              {filteredGalleryItems.length > 1 ? (
                <>
                  <button
                    type="button"
                    className="btn o"
                    onClick={() =>
                      setGalleryLightboxIdx(
                        (galleryLightboxIdx - 1 + filteredGalleryItems.length) %
                          filteredGalleryItems.length,
                      )
                    }
                  >
                    ← আগের ছবি
                  </button>
                  <button
                    type="button"
                    className="btn o"
                    onClick={() =>
                      setGalleryLightboxIdx(
                        (galleryLightboxIdx + 1) % filteredGalleryItems.length,
                      )
                    }
                  >
                    পরের ছবি →
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="btn"
                onClick={() => setGalleryLightboxIdx(null)}
              >
                বন্ধ করুন
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Booking Done Confirmation Modal */}
      <Modal open={!!bookingDone} onClose={() => setBookingDone(null)}>
        {bookingDone ? (
          <>
            <h3 style={{marginTop: 0}}>✅ বুকিং জমা হয়েছে</h3>
            <p>আপনার বুকিং নাম্বার:</p>
            <div
              style={{
                fontSize: 30,
                fontWeight: 700,
                color: 'var(--ac)',
                letterSpacing: 1,
                margin: '4px 0 10px',
              }}
            >
              {bookingDone.no}
            </div>
            <p className="br">
              এই নাম্বারটি সংরক্ষণ করুন (স্ক্রিনশট নিতে পারেন)। এই নাম্বার দিয়ে
              পরে বুকিংয়ের অবস্থা দেখতে পারবেন।
              {bookingDone.msg ? (
                <>
                  <br />
                  {bookingDone.msg}
                </>
              ) : null}
            </p>
            <div className="row">
              <button
                type="button"
                className="btn o"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(bookingDone.no)
                    .then(() => onToast('কপি হয়েছে'), () => {});
                }}
              >
                কপি করুন
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setBookingDone(null)}
              >
                ঠিক আছে
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </>
  );
}
