import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updatePassword,
  type User,
} from 'firebase/auth';
import html2canvas from 'html2canvas';
import {jsPDF} from 'jspdf';
import {auth} from '../firebase';
import firestoreRulesText from '../../firestore.rules?raw';
import {
  BD0,
  BR0,
  IS,
  PH,
  SI0,
  ST,
  TK0,
  WI0,
  type AdminTab,
  type Banner,
  type Bike,
  type Booking,
  type BrtaDoc,
  type Camp,
  type GalleryPhoto,
  type Inquiry,
  type Part,
  type Review,
  type ShowroomSettings,
} from '../types';
import {
  approvePendingReview,
  bn,
  compressImage,
  deleteGalleryPhoto,
  deleteItem,
  reorderBikes,
  saveBanner,
  saveBike,
  saveBookingChallan,
  saveCamp,
  saveGalleryPhoto,
  savePart,
  saveReview,
  saveSettings,
  sortBikes,
  updateBookingStatus,
  updateInquiry,
} from '../services/showroomDb';
import {Modal} from './Modal';
import {ChallanContent, MarqueeBar} from './ShowroomChrome';

const MAX_GALLERY = 6;

interface AdminPanelProps {
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  onRetryAdminCheck: () => void;
  onLogout: () => void;
  bikes: Bike[];
  bookings: Booking[];
  inquiries: Inquiry[];
  parts: Part[];
  camps: Camp[];
  banners: Banner[];
  galleryPhotos: GalleryPhoto[];
  reviews: Review[];
  revq: Review[];
  settings: ShowroomSettings;
  onUpdateState: {
    setBikes: React.Dispatch<React.SetStateAction<Bike[]>>;
    setBookings: React.Dispatch<React.SetStateAction<Booking[]>>;
    setInquiries: React.Dispatch<React.SetStateAction<Inquiry[]>>;
    setParts: React.Dispatch<React.SetStateAction<Part[]>>;
    setCamps: React.Dispatch<React.SetStateAction<Camp[]>>;
    setBanners: React.Dispatch<React.SetStateAction<Banner[]>>;
    setGalleryPhotos: React.Dispatch<React.SetStateAction<GalleryPhoto[]>>;
    setReviews: React.Dispatch<React.SetStateAction<Review[]>>;
    setRevq: React.Dispatch<React.SetStateAction<Review[]>>;
    setSettings: React.Dispatch<React.SetStateAction<ShowroomSettings>>;
  };
  onToast: (msg: string) => void;
}

export function AdminPanel({
  user,
  authLoading,
  isAdmin,
  adminChecking,
  onRetryAdminCheck,
  onLogout,
  bikes,
  bookings,
  inquiries,
  parts,
  camps,
  banners,
  galleryPhotos,
  reviews,
  revq,
  settings,
  onUpdateState,
  onToast,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('bikes');

  // Firebase Email/Password Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  // Confirmation delete modal
  const [confirmDelete, setConfirmDelete] = useState<{
    col: string;
    id: string;
  } | null>(null);

  // Bike form state
  const [bikeId, setBikeId] = useState('');
  const [bikeName, setBikeName] = useState('');
  const [bikeModel, setBikeModel] = useState('');
  const [newBikeModel, setNewBikeModel] = useState('');
  const [bikeBrand, setBikeBrand] = useState('');
  const [bikePrice, setBikePrice] = useState('');
  const [bikeOldPrice, setBikeOldPrice] = useState('');
  const [bikeCc, setBikeCc] = useState('');
  const [bikeMileage, setBikeMileage] = useState('');
  const [bikeColor, setBikeColor] = useState('');
  const [bikeFeatures, setBikeFeatures] = useState('');
  const [bikeStock, setBikeStock] = useState<'yes' | 'no'>('yes');
  const [bikeHl, setBikeHl] = useState('');
  const [bikeOrder, setBikeOrder] = useState('');
  const [bikeGallery, setBikeGallery] = useState<string[]>([]);
  const [reordering, setReordering] = useState(false);
  const [rulesUpdateBanner, setRulesUpdateBanner] = useState(false);

  // Part form state
  const [partId, setPartId] = useState('');
  const [partName, setPartName] = useState('');
  const [partCode, setPartCode] = useState('');
  const [partModel, setPartModel] = useState('');
  const [partPrice, setPartPrice] = useState('');
  const [partStock, setPartStock] = useState<'yes' | 'no'>('yes');
  const [partDesc, setPartDesc] = useState('');
  const [partImage, setPartImage] = useState('');

  // Camp form state
  const [campBanner, setCampBanner] = useState('');

  // Banner form state
  const [bannerId, setBannerId] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerCaption, setBannerCaption] = useState('');
  const [bannerBikeId, setBannerBikeId] = useState('');
  const [bannerActive, setBannerActive] = useState(true);
  const [bannerCreatedAt, setBannerCreatedAt] = useState<number | undefined>(
    undefined,
  );
  const [bannerImg, setBannerImg] = useState('');

  // Photo Gallery form state
  const [galleryId, setGalleryId] = useState('');
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [galleryCreatedAt, setGalleryCreatedAt] = useState<number | undefined>(
    undefined,
  );
  const [gallerySource, setGallerySource] = useState<'gallery' | 'banner' | undefined>(
    undefined,
  );
  const [galleryImg, setGalleryImg] = useState('');

  // Challan modal state
  const [challanFormBooking, setChallanFormBooking] = useState<Booking | null>(
    null,
  );
  const [challanViewBooking, setChallanViewBooking] = useState<Booking | null>(
    null,
  );
  const [printBooking, setPrintBooking] = useState<Booking | null>(null);
  const pdfTempRef = useRef<HTMLDivElement>(null);

  // Inquiry modal state
  const [activeInquiry, setActiveInquiry] = useState<Inquiry | null>(null);

  // BRTA editor state
  const [brtaDraft, setBrtaDraft] = useState<BrtaDoc>(() =>
    JSON.parse(
      JSON.stringify(
        settings.brta && Array.isArray(settings.brta.secs)
          ? settings.brta
          : BR0,
      ),
    ),
  );

  useEffect(() => {
    if (settings.brta && Array.isArray(settings.brta.secs)) {
      setBrtaDraft(JSON.parse(JSON.stringify(settings.brta)));
    }
  }, [settings.brta]);

  // Ticker editor state
  const [tickerDraft, setTickerDraft] = useState(
    settings.ticker == null ? TK0 : settings.ticker,
  );
  const [tickerSpeedDraft, setTickerSpeedDraft] = useState<'s' | 'm' | 'f'>(
    settings.tickerSpeed || 'm',
  );

  useEffect(() => {
    setTickerDraft(settings.ticker == null ? TK0 : settings.ticker);
    setTickerSpeedDraft(settings.tickerSpeed || 'm');
  }, [settings.ticker, settings.tickerSpeed]);

  // Settings logo preview
  const [settingsLogo, setSettingsLogo] = useState(settings.logo || '');
  useEffect(() => {
    setSettingsLogo(settings.logo || '');
  }, [settings.logo]);

  // Print handling
  useEffect(() => {
    if (!printBooking) return;
    document.body.classList.add('printing');
    const cleanup = () => {
      document.body.classList.remove('printing');
      setPrintBooking(null);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    const timer = setTimeout(() => {
      try {
        window.print();
      } catch {
        cleanup();
        onToast('প্রিন্ট করা যায়নি');
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      document.body.classList.remove('printing');
      window.removeEventListener('afterprint', cleanup);
    };
  }, [printBooking]);

  const allModels = useMemo(
    () =>
      [...new Set(bikes.map((b) => b.model).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [bikes],
  );

  const subNamesForModel = useMemo(() => {
    const activeModel =
      bikeModel && bikeModel !== '__new' ? bikeModel.trim().toLowerCase() : '';
    return [
      ...new Set(
        bikes
          .filter(
            (b) =>
              (!activeModel ||
                (b.model || '').trim().toLowerCase() === activeModel) &&
              b.name,
          )
          .map((b) => b.name),
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [bikes, bikeModel]);

  const handleFirebaseLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) return;
    setLoginBusy(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      setLoginPassword('');
      onToast('লগইন সফল হয়েছে');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as {code: string}).code)
          : '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        onToast('ইউজার আইডি (ইমেইল) বা পাসওয়ার্ড ভুল হয়েছে');
      } else if (code === 'auth/invalid-email') {
        onToast('সঠিক ইমেইল ফরম্যাট দিন');
      } else if (code === 'auth/operation-not-allowed') {
        onToast('ইমেইল ও পাসওয়ার্ড লগইন চালু করা হয়নি');
      } else if (code === 'auth/too-many-requests') {
        onToast('অনেকবার ভুল চেষ্টা হয়েছে — কিছুক্ষণ পর আবার চেষ্টা করুন');
      } else {
        onToast('লগইন ব্যর্থ হয়েছে');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!loginEmail.trim()) {
      onToast('রিসেট লিংক পেতে আগে ইউজার আইডি (ইমেইল) লিখুন');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, loginEmail.trim());
      onToast('পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে');
    } catch {
      onToast('পাসওয়ার্ড রিসেট ইমেইল পাঠানো যায়নি');
    }
  };

  if (authLoading || adminChecking) {
    return (
      <div className="w" style={{maxWidth: 440, paddingTop: 50}}>
        <div className="pn">যাচাই করা হচ্ছে...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w" style={{maxWidth: 440, paddingTop: 50}}>
        <div className="pn">
          <h2 style={{marginTop: 0}}>🔐 অ্যাডমিন লগইন</h2>
          <p className="br" style={{marginTop: -6}}>
            ইমেইল ও পাসওয়ার্ড দিয়ে অ্যাডমিন প্যানেলে প্রবেশ করুন।
          </p>
          <form className="sr-form" onSubmit={handleFirebaseLogin}>
            <label>
              ইউজার আইডি (ইমেইল)
              <input
                type="email"
                name="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@example.com"
                autoComplete="username"
                required
              />
            </label>
            <label>
              পাসওয়ার্ড
              <input
                type="password"
                name="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="পাসওয়ার্ড"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="btn" disabled={loginBusy}>
              {loginBusy ? 'লগইন হচ্ছে...' : 'লগইন করুন'}
            </button>
            <button
              type="button"
              className="btn o s"
              onClick={handlePasswordReset}
            >
              পাসওয়ার্ড ভুলে গেছেন? রিসেট লিংক পাঠান
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="w" style={{maxWidth: 560, paddingTop: 40}}>
        <div className="pn">
          <h2 style={{marginTop: 0}}>⚠️ অ্যাডমিন অনুমোদন প্রয়োজন</h2>
          <p>
            আপনি <b>{user.email}</b> হিসেবে লগইন করেছেন, কিন্তু
            এই অ্যাকাউন্টটি অ্যাডমিন হিসেবে অনুমোদিত নয়।
          </p>
          <p className="br">
            Firebase Console → Firestore Database-এ গিয়ে <b>admins</b>{' '}
            কালেকশনে নিচের UID দিয়ে একটি ডকুমেন্ট তৈরি করুন (Document ID =
            নিচের UID, ফিল্ড: <code>role: &quot;admin&quot;</code>):
          </p>
          <div
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--bd)',
              borderRadius: 8,
              padding: '10px 12px',
              fontFamily: 'monospace',
              wordBreak: 'break-all',
              marginBottom: 12,
            }}
          >
            {user.uid}
          </div>
          <div className="row" style={{flexWrap: 'wrap'}}>
            <button
              type="button"
              className="btn o"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(user.uid)
                  .then(() => onToast('UID কপি হয়েছে'), () => {});
              }}
            >
              UID কপি করুন
            </button>
            <button
              type="button"
              className="btn"
              onClick={onRetryAdminCheck}
            >
              আবার যাচাই করুন
            </button>
            <button type="button" className="btn o" onClick={onLogout}>
              লগআউট
            </button>
          </div>
        </div>
      </div>
    );
  }

  const resetBikeForm = () => {
    setBikeId('');
    setBikeName('');
    setBikeModel('');
    setNewBikeModel('');
    setBikeBrand('');
    setBikePrice('');
    setBikeOldPrice('');
    setBikeCc('');
    setBikeMileage('');
    setBikeColor('');
    setBikeFeatures('');
    setBikeStock('yes');
    setBikeHl('');
    setBikeOrder('');
    setBikeGallery([]);
  };

  const handleBikeImages = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    let next = [...bikeGallery];
    for (const f of files) {
      if (next.length >= MAX_GALLERY) {
        onToast(`সর্বোচ্চ ${MAX_GALLERY}টি ছবি দেওয়া যাবে`);
        break;
      }
      const dataUrl = await compressImage(f, 640, 'image/jpeg', 0.62);
      next.push(dataUrl);
      if (JSON.stringify(next).length > 190000) {
        next.pop();
        onToast('ছবির মোট সাইজ বেশি হয়ে যাচ্ছে — কম ছবি বা ছোট ছবি দিন');
        break;
      }
    }
    e.target.value = '';
    setBikeGallery(next);
  };

  const isPermissionError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    return msg.includes('Missing or insufficient permissions');
  };

  const handleSaveBike = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedModel =
      bikeModel === '__new' ? newBikeModel.trim() : bikeModel.trim();
    if (!bikeName.trim() || !resolvedModel) {
      onToast('মডেল ও মোটরসাইকেলের নাম দিন');
      return;
    }

    const parsedPrice = Number(bikePrice || 0);
    const parsedOldPrice = bikeOldPrice.trim()
      ? Math.round(Number(bikeOldPrice))
      : undefined;
    if (
      parsedOldPrice !== undefined &&
      (!Number.isFinite(parsedOldPrice) || parsedOldPrice <= parsedPrice)
    ) {
      onToast(
        'আগের দাম বর্তমান দামের চেয়ে বেশি হতে হবে (অফার না থাকলে খালি রাখুন)',
      );
      return;
    }

    const parsedOrder = bikeOrder.trim()
      ? Math.max(1, Math.round(Number(bikeOrder)))
      : undefined;
    const existingBike = bikeId ? bikes.find((b) => b.id === bikeId) : undefined;
    const maxOrder = bikes.reduce((m, b) => Math.max(m, b.order || 0), 0);
    const defaultOrder = existingBike
      ? (existingBike.order ?? bikes.indexOf(existingBike) + 1)
      : Math.max(maxOrder, bikes.length) + 1;

    try {
      const saved = await saveBike({
        id: bikeId || undefined,
        name: bikeName.trim(),
        model: resolvedModel,
        brand: bikeBrand.trim(),
        price: parsedPrice,
        oldPrice: parsedOldPrice,
        cc: bikeCc.trim(),
        mileage: bikeMileage.trim(),
        color: bikeColor.trim(),
        features: bikeFeatures,
        stock: bikeStock,
        hl: bikeHl,
        image: bikeGallery[0] || '',
        gallery: bikeGallery,
        order: parsedOrder ?? defaultOrder,
      });

      if (parsedOrder !== undefined) {
        const others = bikes.filter((b) => b.id !== saved.id);
        const targetIndex = Math.min(others.length, Math.max(0, parsedOrder - 1));
        const arranged = [...others];
        arranged.splice(targetIndex, 0, saved);
        const reordered = await reorderBikes(arranged);
        onUpdateState.setBikes(reordered);
      } else {
        onUpdateState.setBikes((prev) => {
          const idx = prev.findIndex((b) => b.id === saved.id);
          const next =
            idx >= 0
              ? prev.map((b) => (b.id === saved.id ? saved : b))
              : [...prev, saved];
          return sortBikes(next);
        });
      }

      setRulesUpdateBanner(false);
      onToast('সংরক্ষিত হয়েছে');
      resetBikeForm();
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesUpdateBanner(true);
        window.scrollTo({top: 0, behavior: 'smooth'});
        onToast('Firestore Rules আপডেট করে Publish করা প্রয়োজন');
      } else {
        onToast('সংরক্ষণ করতে সমস্যা হয়েছে');
      }
    }
  };

  const handleEditBike = (b: Bike) => {
    const idx = bikes.findIndex((x) => x.id === b.id);
    setBikeId(b.id);
    setBikeName(b.name || '');
    setBikeModel(b.model || '');
    setNewBikeModel('');
    setBikeBrand(b.brand || '');
    setBikePrice(String(b.price ?? ''));
    setBikeOldPrice(b.oldPrice && b.oldPrice > 0 ? String(b.oldPrice) : '');
    setBikeCc(b.cc || '');
    setBikeMileage(b.mileage || '');
    setBikeColor(b.color || '');
    setBikeFeatures(b.features || '');
    setBikeStock(b.stock === 'no' ? 'no' : 'yes');
    setBikeHl(b.hl === '1' ? '1' : '');
    setBikeOrder(String(b.order ?? (idx >= 0 ? idx + 1 : '')));
    const gal =
      b.gallery && b.gallery.length > 0 ? b.gallery : b.image ? [b.image] : [];
    setBikeGallery(gal);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleMoveBike = async (
    index: number,
    targetIndex: number,
  ) => {
    if (
      reordering ||
      index < 0 ||
      index >= bikes.length ||
      targetIndex < 0 ||
      targetIndex >= bikes.length ||
      index === targetIndex
    ) {
      return;
    }
    setReordering(true);
    try {
      const arranged = [...bikes];
      const [moved] = arranged.splice(index, 1);
      arranged.splice(targetIndex, 0, moved);
      const updated = await reorderBikes(arranged);
      onUpdateState.setBikes(updated);
      setRulesUpdateBanner(false);
      onToast('সিরিয়াল আপডেট হয়েছে');
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesUpdateBanner(true);
        onToast('নতুন Firestore Rules Publish করা প্রয়োজন');
      } else {
        onToast('সিরিয়াল পরিবর্তন ব্যর্থ হয়েছে');
      }
    } finally {
      setReordering(false);
    }
  };

  const handleToggleHighlight = async (b: Bike) => {
    try {
      const updated = await saveBike({
        ...b,
        hl: b.hl === '1' ? '' : '1',
      });
      onUpdateState.setBikes((prev) =>
        prev.map((x) => (x.id === updated.id ? updated : x)),
      );
      setRulesUpdateBanner(false);
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesUpdateBanner(true);
        onToast('নতুন Firestore Rules Publish করা প্রয়োজন');
      } else {
        onToast('আপডেট করা যায়নি');
      }
    }
  };

  const handleAddDemoBikes = async () => {
    const demoList: Array<Omit<Bike, 'id'>> = [
      {
        name: 'Pulsar N160',
        model: 'PULSAR',
        brand: 'Bajaj',
        price: 335000,
        cc: '164',
        mileage: '50',
        color: 'Black',
        features: 'ডুয়াল চ্যানেল ABS\nLED হেডলাইট\nডিজিটাল মিটার',
        stock: 'yes',
        order: 1,
      },
      {
        name: 'Discover 125',
        model: 'DISCOVER',
        brand: 'Bajaj',
        price: 178000,
        cc: '125',
        mileage: '65',
        color: 'Red',
        features: 'ডিস্ক ব্রেক\nকম্ফোর্ট সিট',
        stock: 'yes',
        order: 2,
      },
      {
        name: 'Platina 110',
        model: 'PLATINA',
        brand: 'Bajaj',
        price: 138000,
        cc: '115',
        mileage: '70',
        color: 'Blue',
        features: 'কম্ফোর্ট টেক\nউচ্চ মাইলেজ',
        stock: 'yes',
        order: 3,
      },
      {
        name: 'CT 100',
        model: 'CT',
        brand: 'Bajaj',
        price: 112000,
        cc: '102',
        mileage: '75',
        color: 'Black',
        features: 'মজবুত ফ্রেম\nকম খরচ',
        stock: 'yes',
        order: 4,
      },
    ];
    try {
      const savedList: Bike[] = [];
      for (const item of demoList) {
        savedList.push(await saveBike(item));
      }
      onUpdateState.setBikes((prev) => sortBikes([...prev, ...savedList]));
      setRulesUpdateBanner(false);
      onToast('ডেমো ডাটা যোগ হয়েছে');
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesUpdateBanner(true);
        onToast('নতুন Firestore Rules Publish করা প্রয়োজন');
      } else {
        onToast('ডেমো ডাটা যোগ করতে সমস্যা হয়েছে');
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const {col, id} = confirmDelete;
    setConfirmDelete(null);
    if (col === 'gallery') {
      const target = galleryPhotos.find((x) => x.id === id);
      if (target) {
        await deleteGalleryPhoto(target);
      } else {
        await deleteItem(col, id);
      }
      onUpdateState.setGalleryPhotos((p) => p.filter((x) => x.id !== id));
      if (galleryId === id) {
        resetGalleryForm();
      }
      onToast('ডিলিট হয়েছে');
      return;
    }
    await deleteItem(col, id);
    if (col === 'bikes')
      onUpdateState.setBikes((p) => p.filter((x) => x.id !== id));
    if (col === 'bookings')
      onUpdateState.setBookings((p) => p.filter((x) => x.id !== id));
    if (col === 'inquiries')
      onUpdateState.setInquiries((p) => p.filter((x) => x.id !== id));
    if (col === 'parts')
      onUpdateState.setParts((p) => p.filter((x) => x.id !== id));
    if (col === 'camps')
      onUpdateState.setCamps((p) => p.filter((x) => x.id !== id));
    if (col === 'banners') {
      onUpdateState.setBanners((p) => p.filter((x) => x.id !== id));
      if (bannerId === id) {
        resetBannerForm();
      }
    }
    if (col === 'reviews')
      onUpdateState.setReviews((p) => p.filter((x) => x.id !== id));
    if (col === 'revq')
      onUpdateState.setRevq((p) => p.filter((x) => x.id !== id));
    onToast('ডিলিট হয়েছে');
  };

  const handleExportBookingsCsv = () => {
    const q = (v: unknown) =>
      `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const header = [
      'বুকিং নং',
      'তারিখ',
      'ধরন',
      'গ্রাহক',
      'মোবাইল',
      'ঠিকানা',
      'আইটেম',
      'মূল্য',
      'পেমেন্ট',
      'TrxID',
      'প্রেরক',
      'অবস্থা',
    ];
    const rows = [...bookings]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((b) => [
        b.no || '',
        new Date(b.createdAt).toLocaleDateString('en-GB'),
        {service: 'সার্ভিস', part: 'পার্টস', bike: 'বাইক'}[b.type] || 'বাইক',
        b.name,
        b.phone,
        b.address || '',
        b.bikeName,
        b.price ?? '',
        b.paid ?? '',
        b.trx || '',
        b.sender || '',
        ST[b.status] || b.status,
      ]);
    const csv = '\ufeff' + [header, ...rows].map((r) => r.map(q).join(',')).join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bookings.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleBookingStatusChange = async (
    b: Booking,
    status: Booking['status'],
  ) => {
    const updated = await updateBookingStatus(b, status);
    onUpdateState.setBookings((prev) =>
      prev.map((x) => (x.id === updated.id ? updated : x)),
    );
    onToast('বুকিং অবস্থা আপডেট হয়েছে');
  };

  const handleSaveChallan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!challanFormBooking) return;
    const fd = new FormData(e.currentTarget);
    const updated = await saveBookingChallan(challanFormBooking, {
      chassis: String(fd.get('chassis') || ''),
      engine: String(fd.get('engine') || ''),
      color: String(fd.get('color') || ''),
      dnote: String(fd.get('dnote') || ''),
    });
    onUpdateState.setBookings((prev) =>
      prev.map((x) => (x.id === updated.id ? updated : x)),
    );
    setChallanFormBooking(null);
    setChallanViewBooking(updated);
  };

  const handleDownloadChallanPdf = async (b: Booking) => {
    setChallanViewBooking(b);
    await new Promise((r) => setTimeout(r, 80));
    const el = pdfTempRef.current;
    if (!el) return;
    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: '#fff',
        useCORS: true,
      });
      const pdf = new jsPDF({unit: 'pt', format: 'a4'});
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const m = 28;
      let iw = pw - 2 * m;
      let ih = (canvas.height * iw) / canvas.width;
      if (ih > ph - 2 * m) {
        ih = ph - 2 * m;
        iw = (canvas.width * ih) / canvas.height;
      }
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', m, m, iw, ih);
      const safeNo = String(b.no || b.id || 'DC').replace(/[^A-Za-z0-9-]/g, '');
      pdf.save(`challan-${safeNo}.pdf`);
    } catch {
      onToast('PDF তৈরি করা যায়নি — প্রিন্ট থেকে Save as PDF ব্যবহার করুন');
    }
  };

  const handleSaveInquiryUpdate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeInquiry) return;
    const fd = new FormData(e.currentTarget);
    const date = String(fd.get('date') || '');
    const comment = String(fd.get('comment') || '').trim();
    const status = String(fd.get('status') || 'processing') as Inquiry['status'];
    const existingHistory = activeInquiry.history?.length
      ? [...activeInquiry.history]
      : activeInquiry.comment
        ? [
            {
              date: activeInquiry.date || '',
              comment: activeInquiry.comment,
              status: activeInquiry.status,
              at: activeInquiry.createdAt,
            },
          ]
        : [];
    existingHistory.push({date, comment, status, at: Date.now()});

    const updated = await updateInquiry(activeInquiry, {
      date,
      comment,
      status,
      history: existingHistory,
      read: true,
    });
    onUpdateState.setInquiries((prev) =>
      prev.map((x) => (x.id === updated.id ? updated : x)),
    );
    setActiveInquiry(updated);
    e.currentTarget.reset();
    onToast('সেভ হয়েছে');
  };

  const resetPartForm = () => {
    setPartId('');
    setPartName('');
    setPartCode('');
    setPartModel('');
    setPartPrice('');
    setPartStock('yes');
    setPartDesc('');
    setPartImage('');
  };

  const handleSavePart = async (e: FormEvent) => {
    e.preventDefault();
    const saved = await savePart({
      id: partId || undefined,
      name: partName,
      code: partCode,
      model: partModel,
      price: Number(partPrice || 0),
      stock: partStock,
      desc: partDesc,
      image: partImage,
    });
    onUpdateState.setParts((prev) => {
      const idx = prev.findIndex((p) => p.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [...prev, saved];
    });
    onToast('সংরক্ষিত হয়েছে');
    resetPartForm();
  };

  const handleSaveCamp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const saved = await saveCamp({
      title: String(fd.get('title') || ''),
      date: String(fd.get('date') || ''),
      location: String(fd.get('location') || ''),
      note: String(fd.get('note') || ''),
      banner: campBanner,
    });
    onUpdateState.setCamps((prev) => [...prev, saved]);
    form.reset();
    setCampBanner('');
    onToast('ক্যাম্প যোগ হয়েছে');
  };

  const resetBannerForm = () => {
    setBannerId('');
    setBannerTitle('');
    setBannerCaption('');
    setBannerBikeId('');
    setBannerActive(true);
    setBannerCreatedAt(undefined);
    setBannerImg('');
  };

  const handleEditBanner = (b: Banner) => {
    setBannerId(b.id);
    setBannerTitle(b.title || '');
    setBannerCaption(b.caption || '');
    setBannerBikeId(b.bikeId || '');
    setBannerActive(b.active !== false);
    setBannerCreatedAt(b.createdAt);
    setBannerImg(b.image || '');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSaveBanner = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!bannerImg) {
      onToast('ব্যানার বা পোস্টারের ছবি আপলোড করুন');
      return;
    }
    const isEditing = Boolean(bannerId);
    try {
      const saved = await saveBanner({
        id: bannerId || undefined,
        image: bannerImg,
        title: bannerTitle,
        caption: bannerCaption,
        bikeId: bannerBikeId,
        active: isEditing ? bannerActive : true,
        createdAt: isEditing ? bannerCreatedAt : undefined,
      });
      onUpdateState.setBanners((prev) =>
        isEditing
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [...prev, saved],
      );
      resetBannerForm();
      onToast(isEditing ? 'ব্যানার আপডেট হয়েছে' : 'ব্যানার যোগ হয়েছে');
    } catch {
      onToast('ব্যানার সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  const resetGalleryForm = () => {
    setGalleryId('');
    setGalleryTitle('');
    setGalleryCaption('');
    setGalleryCreatedAt(undefined);
    setGallerySource(undefined);
    setGalleryImg('');
  };

  const handleEditGalleryPhoto = (g: GalleryPhoto) => {
    setGalleryId(g.id);
    setGalleryTitle(g.title || '');
    setGalleryCaption(g.caption || '');
    setGalleryCreatedAt(g.createdAt);
    setGallerySource(g.source);
    setGalleryImg(g.image || '');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleSaveGalleryPhoto = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!galleryImg) {
      onToast('গ্যালারির ছবি আপলোড করুন');
      return;
    }
    const isEditing = Boolean(galleryId);
    try {
      const saved = await saveGalleryPhoto({
        id: galleryId || undefined,
        image: galleryImg,
        title: galleryTitle,
        caption: galleryCaption,
        createdAt: isEditing ? galleryCreatedAt : undefined,
        source: isEditing ? gallerySource : undefined,
      });
      onUpdateState.setGalleryPhotos((prev) =>
        isEditing
          ? prev.map((x) => (x.id === saved.id ? saved : x))
          : [saved, ...prev],
      );
      resetGalleryForm();
      onToast(isEditing ? 'ছবি আপডেট হয়েছে' : 'গ্যালারিতে ছবি যোগ হয়েছে');
    } catch {
      onToast('ছবি সংরক্ষণ করতে সমস্যা হয়েছে');
    }
  };

  const handleSaveEmiSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const num = (v: FormDataEntryValue | null, d: number) => {
      const parsed = parseFloat(String(v ?? ''));
      return Number.isNaN(parsed) ? d : parsed;
    };
    const mx = Math.max(0, num(fd.get('crMax'), 60000));
    const mo = Math.max(1, Math.round(num(fd.get('crMonths'), 6)));
    const fr = Math.max(0, Math.round(num(fd.get('crFree'), 1)));
    if (fr > mo) {
      onToast('ইন্টারেস্ট ছাড়ের মাস সর্বোচ্চ সময়ের চেয়ে বেশি হতে পারে না');
      return;
    }
    const updated = await saveSettings({
      ...settings,
      emiOn: String(fd.get('emiOn') || '1') as '0' | '1',
      crMax: mx,
      crMonths: mo,
      crRate: Math.max(0, num(fd.get('crRate'), 2)),
      crFree: fr,
      emiNote: String(fd.get('emiNote') || '').trim(),
      trOn: String(fd.get('trOn') || '1') as '0' | '1',
    });
    onUpdateState.setSettings(updated);
    onToast('সংরক্ষিত হয়েছে');
  };

  const handleSaveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const updated = await saveSettings({
      ...settings,
      name: String(fd.get('name') || ''),
      tagline: String(fd.get('tagline') || ''),
      phone: String(fd.get('phone') || ''),
      whatsapp: String(fd.get('whatsapp') || ''),
      address: String(fd.get('address') || ''),
      hours: String(fd.get('hours') || ''),
      badge: String(fd.get('badge') || ''),
      bkash: String(fd.get('bkash') || ''),
      bkashType: String(fd.get('bkashType') || ''),
      facebook: String(fd.get('facebook') || ''),
      youtube: String(fd.get('youtube') || ''),
      instagram: String(fd.get('instagram') || ''),
      tiktok: String(fd.get('tiktok') || ''),
      serviceInfo: String(fd.get('serviceInfo') || ''),
      warrantyInfo: String(fd.get('warrantyInfo') || ''),
      logo: settingsLogo,
    });
    onUpdateState.setSettings(updated);
    onToast('সেটিংস সংরক্ষিত');
  };

  const handleFirebasePasswordChange = async (
    e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const cur = String(fd.get('cur') || '');
    const n1 = String(fd.get('n1') || '');
    const n2 = String(fd.get('n2') || '');
    if (n1.length < 6) {
      onToast('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }
    if (n1 !== n2) {
      onToast('নতুন পাসওয়ার্ড দুটি মিলছে না');
      return;
    }
    if (!user.email) return;
    try {
      const cred = EmailAuthProvider.credential(user.email, cur);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, n1);
      form.reset();
      onToast('পাসওয়ার্ড পরিবর্তন হয়েছে');
    } catch {
      onToast('বর্তমান পাসওয়ার্ড ভুল বা পুনরায় লগইন প্রয়োজন');
    }
  };

  const pendingBookingsCount = bookings.filter(
    (b) => b.status === 'pending',
  ).length;
  const unreadInqCount = inquiries.filter((i) => !i.read).length;

  const tabs: Array<[AdminTab, string]> = [
    ['bikes', '🏍️ বাইক'],
    ['bookings', `📋 বুকিং (${pendingBookingsCount})`],
    ['challans', '🧾 চালান রিপোর্ট'],
    ['inquiries', `✉️ ইনকোয়ারি (${unreadInqCount})`],
    ['parts', '⚙️ স্পেয়ার পার্টস'],
    ['camps', '📍 সার্ভিস ক্যাম্প'],
    ['banners', '📣 ব্যানার / পোস্টার'],
    ['gallery', '🖼️ ফটো গ্যালারি'],
    [
      'reviews',
      `⭐ গ্রাহকের মতামত${revq.length ? ` (${revq.length} নতুন)` : ''}`,
    ],
    ['emi', '💰 কিস্তি ও টেস্ট রাইড'],
    ['brta', '📄 BRTA ডকুমেন্ট'],
    ['ticker', '📢 রুলিং টেক্সট'],
    ['settings', '⚙️ সেটিংস'],
  ];

  const sortedBookings = [...bookings].sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const challanBookings = bookings
    .filter((b) => Boolean(b.challanAt))
    .sort((a, b) => (b.challanAt || 0) - (a.challanAt || 0));
  const sortedInquiries = [...inquiries].sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const sortedCamps = [...camps].sort((a, b) =>
    String(b.date).localeCompare(String(a.date)),
  );
  const sortedBanners = [...banners]
    .filter((b) => b.bikeId !== '__gallery__')
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const sortedGalleryPhotos = [...galleryPhotos].sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  );
  const sortedReviews = [...reviews].sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  );
  const sortedRevq = [...revq].sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  );

  return (
    <div className="w no-print" style={{paddingBottom: 40}}>
      <div
        className="br"
        style={{
          marginTop: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span>
          👤 অ্যাডমিন: <b>{user.email}</b>
        </span>
      </div>

      <div className="tabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn o s ${tab === key ? 'on' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {rulesUpdateBanner ? (
        <div className="pn" style={{borderColor: 'var(--ac)', marginBottom: 14}}>
          <b>⚠️ আপডেটেড Firestore Rules Publish করা প্রয়োজন</b>
          <p className="br" style={{margin: '6px 0 10px'}}>
            মোটরসাইকেলের সিরিয়াল (<code>order</code>) বা নতুন ফিল্ড সংরক্ষণ
            করতে Firebase Console (<code>bjaja-motors</code>) → Firestore Database →{' '}
            <b>Rules</b>-এ নিচের বাটন থেকে নতুন Rules কপি করে পেস্ট ও{' '}
            <b>Publish</b> করুন।
          </p>
          <div className="row" style={{flexWrap: 'wrap', paddingTop: 0}}>
            <button
              type="button"
              className="btn s"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(firestoreRulesText)
                  .then(() => onToast('আপডেটেড Firestore Rules কপি হয়েছে'), () => {});
              }}
            >
              📋 Firestore Rules কপি করুন
            </button>
            <a
              className="btn o s"
              href="https://console.firebase.google.com/project/bjaja-motors/firestore/rules"
              target="_blank"
              rel="noopener noreferrer"
            >
              🔗 Firebase Rules খুলুন
            </a>
            <button
              type="button"
              className="btn o s"
              onClick={() => setRulesUpdateBanner(false)}
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      ) : null}

      {/* 1. BIKES */}
      {tab === 'bikes' ? (
        <>
          <div className="pn">
            <h3 style={{marginTop: 0}}>
              {bikeId ? 'মোটরসাইকেল আপডেট করুন' : 'নতুন মোটরসাইকেল যোগ করুন'}
            </h3>
            <form className="sr-form" onSubmit={handleSaveBike}>
              <div className="ft">
                <select
                  value={bikeModel}
                  onChange={(e) => setBikeModel(e.target.value)}
                  required
                >
                  <option value="">— মডেল সিলেক্ট করুন (মেইন ক্যাটাগরি) —</option>
                  {allModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  {bikeModel &&
                  bikeModel !== '__new' &&
                  !allModels.includes(bikeModel) ? (
                    <option value={bikeModel}>{bikeModel}</option>
                  ) : null}
                  <option value="__new">➕ নতুন মডেল যোগ করুন</option>
                </select>

                {bikeModel === '__new' ? (
                  <input
                    value={newBikeModel}
                    onChange={(e) => setNewBikeModel(e.target.value)}
                    placeholder="নতুন মডেলের নাম লিখুন (যেমন: PULSAR)"
                    required
                  />
                ) : null}

                <input
                  list="bike-names-list"
                  value={bikeName}
                  onChange={(e) => setBikeName(e.target.value)}
                  placeholder="মোটরসাইকেলের নাম / সাব ক্যাটাগরি (যেমন: PULSAR 150 SD ABS)"
                  required
                />
                <datalist id="bike-names-list">
                  {subNamesForModel.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>

                <input
                  value={bikeBrand}
                  onChange={(e) => setBikeBrand(e.target.value)}
                  placeholder="ব্র্যান্ড (ঐচ্ছিক)"
                />
                <label>
                  বর্তমান / অফার দাম (৳) *
                  <input
                    type="number"
                    min={0}
                    value={bikePrice}
                    onChange={(e) => setBikePrice(e.target.value)}
                    placeholder="বর্তমান দাম (যেমন: 345100)"
                    required
                  />
                </label>
                <label>
                  আগের দাম (৳) — অফার থাকলে দিন (ঐচ্ছিক)
                  <input
                    type="number"
                    min={0}
                    value={bikeOldPrice}
                    onChange={(e) => setBikeOldPrice(e.target.value)}
                    placeholder="আগের দাম (যেমন: 365100, না থাকলে খালি)"
                  />
                </label>
                <input
                  value={bikeCc}
                  onChange={(e) => setBikeCc(e.target.value)}
                  placeholder="ইঞ্জিন (CC)"
                />
                <input
                  value={bikeMileage}
                  onChange={(e) => setBikeMileage(e.target.value)}
                  placeholder="মাইলেজ"
                />
                <input
                  value={bikeColor}
                  onChange={(e) => setBikeColor(e.target.value)}
                  placeholder="রং"
                />
                <input
                  type="number"
                  min={1}
                  value={bikeOrder}
                  onChange={(e) => setBikeOrder(e.target.value)}
                  placeholder="সিরিয়াল (১ দিলে প্রথমে, খালি রাখলে শেষে)"
                />
              </div>

              {bikeOldPrice.trim() && Number(bikePrice || 0) >= 0 ? (
                Number(bikeOldPrice) > Number(bikePrice || 0) ? (
                  <div className="br" style={{color: 'var(--ok)', fontWeight: 600}}>
                    🏷️ অফার প্রিভিউ: আগের দাম{' '}
                    <s>৳ {bn(Number(bikeOldPrice))}</s> → বর্তমান দাম{' '}
                    <b>৳ {bn(Number(bikePrice || 0))}</b> (ছাড় ৳{' '}
                    {bn(Number(bikeOldPrice) - Number(bikePrice || 0))})
                  </div>
                ) : (
                  <div className="br" style={{color: 'var(--ac)'}}>
                    ⚠️ আগের দাম বর্তমান দামের চেয়ে বেশি হতে হবে।
                  </div>
                )
              ) : null}

              <textarea
                rows={4}
                value={bikeFeatures}
                onChange={(e) => setBikeFeatures(e.target.value)}
                placeholder="ফিচার (প্রতি লাইনে একটি)"
              />

              <select
                value={bikeStock}
                onChange={(e) =>
                  setBikeStock(e.target.value === 'no' ? 'no' : 'yes')
                }
              >
                <option value="yes">স্টকে আছে</option>
                <option value="no">স্টক শেষ</option>
              </select>

              <label>
                🔥 হাইলাইট (নতুন বাইক হলে ওয়েবসাইটের হেডারে নাম হাইলাইট হয়ে
                দেখাবে)
                <select
                  value={bikeHl}
                  onChange={(e) => setBikeHl(e.target.value)}
                >
                  <option value="">না</option>
                  <option value="1">হ্যাঁ — হেডারে হাইলাইট করুন</option>
                </select>
              </label>

              <label>
                ছবি আপলোড (একসাথে একাধিক ছবি বাছাই করুন, সর্বোচ্চ {MAX_GALLERY}
                টি)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleBikeImages}
                />
              </label>

              {bikeGallery.length > 0 ? (
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    margin: '8px 0',
                  }}
                >
                  {bikeGallery.map((u, idx) => (
                    <div key={idx} style={{position: 'relative'}}>
                      <img
                        src={u}
                        alt=""
                        style={{
                          width: 92,
                          height: 70,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: idx
                            ? '1px solid var(--bd)'
                            : '2px solid var(--ac)',
                        }}
                      />
                      {idx > 0 ? (
                        <button
                          type="button"
                          className="btn s"
                          style={{
                            position: 'absolute',
                            left: 2,
                            bottom: 2,
                            padding: '0 6px',
                          }}
                          onClick={() => {
                            const copy = [...bikeGallery];
                            const [picked] = copy.splice(idx, 1);
                            copy.unshift(picked);
                            setBikeGallery(copy);
                          }}
                        >
                          ★
                        </button>
                      ) : (
                        <span
                          className="tag ok"
                          style={{
                            position: 'absolute',
                            left: 2,
                            bottom: 2,
                            background: '#fff',
                          }}
                        >
                          কভার
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn s"
                        style={{
                          position: 'absolute',
                          right: 2,
                          top: 2,
                          padding: '0 6px',
                        }}
                        onClick={() =>
                          setBikeGallery(bikeGallery.filter((_, j) => j !== idx))
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="br" style={{marginBottom: 8}}>
                প্রথম ছবিটি কভার ছবি হিসেবে দেখাবে। ★ চাপলে সেই ছবি কভার হবে, ✕
                চাপলে মুছে যাবে।
              </div>

              <div className="row">
                <button className="btn">সংরক্ষণ করুন</button>
                <button
                  type="button"
                  className="btn o"
                  onClick={resetBikeForm}
                >
                  রিসেট
                </button>
              </div>
            </form>
          </div>

          <div className="tw">
            <table className="sr-table">
              <thead>
                <tr>
                  <th>ক্রম</th>
                  <th>ছবি</th>
                  <th>মোটরসাইকেল ও মডেল</th>
                  <th>দাম</th>
                  <th>স্টক</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {bikes.length > 0 ? (
                  bikes.map((b, idx) => (
                    <tr key={b.id}>
                      <td style={{whiteSpace: 'nowrap'}}>
                        <b>{bn(idx + 1)}</b>
                        <div style={{display: 'flex', gap: 4, marginTop: 4}}>
                          <button
                            type="button"
                            className="btn o s"
                            title="প্রথমে আনুন"
                            disabled={idx === 0 || reordering}
                            style={idx === 0 ? {opacity: 0.4} : undefined}
                            onClick={() => handleMoveBike(idx, 0)}
                          >
                            🔝 প্রথমে
                          </button>
                          <button
                            type="button"
                            className="btn o s"
                            title="উপরে তুলুন"
                            disabled={idx === 0 || reordering}
                            style={idx === 0 ? {opacity: 0.4} : undefined}
                            onClick={() => handleMoveBike(idx, idx - 1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn o s"
                            title="নিচে নামান"
                            disabled={idx === bikes.length - 1 || reordering}
                            style={
                              idx === bikes.length - 1
                                ? {opacity: 0.4}
                                : undefined
                            }
                            onClick={() => handleMoveBike(idx, idx + 1)}
                          >
                            ↓
                          </button>
                        </div>
                      </td>
                      <td>
                        <img
                          src={b.image || PH}
                          width={56}
                          alt=""
                          style={{borderRadius: 6}}
                        />
                      </td>
                      <td>
                        <b>{b.name || b.model}</b>
                        {b.hl === '1' ? (
                          <>
                            {' '}
                            <span className="tag ok">🔥 হাইলাইট</span>
                          </>
                        ) : null}
                        <br />
                        <span className="br">
                          মডেল: {b.model}
                          {b.brand && b.brand !== b.model
                            ? ` · ${b.brand}`
                            : ''}
                        </span>
                      </td>
                      <td>
                        <div>৳ {bn(b.price)}</div>
                        {b.oldPrice && b.oldPrice > b.price ? (
                          <div className="br">
                            আগের: <s>৳ {bn(b.oldPrice)}</s> · ছাড় ৳{' '}
                            {bn(b.oldPrice - b.price)}
                          </div>
                        ) : null}
                      </td>
                      <td>{b.stock === 'no' ? 'শেষ' : 'আছে'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn o s"
                          onClick={() => handleToggleHighlight(b)}
                        >
                          {b.hl === '1' ? 'হাইলাইট বন্ধ' : '🔥 হাইলাইট'}
                        </button>{' '}
                        <button
                          type="button"
                          className="btn o s"
                          onClick={() => handleEditBike(b)}
                        >
                          এডিট
                        </button>{' '}
                        <button
                          type="button"
                          className="btn s"
                          onClick={() =>
                            setConfirmDelete({col: 'bikes', id: b.id})
                          }
                        >
                          ডিলিট
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="em">
                      কোনো বাইক নেই
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!bikes.length ? (
            <p>
              <button
                type="button"
                className="btn o"
                onClick={handleAddDemoBikes}
              >
                ডেমো ডাটা যোগ করুন
              </button>
            </p>
          ) : null}
        </>
      ) : null}

      {/* 2. BOOKINGS */}
      {tab === 'bookings' ? (
        <>
          <div style={{marginBottom: 10}}>
            <button
              type="button"
              className="btn o s"
              onClick={handleExportBookingsCsv}
            >
              ⬇️ বুকিং CSV এক্সপোর্ট (Excel)
            </button>
          </div>
          <div className="tw">
            <table className="sr-table">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>গ্রাহক</th>
                  <th>বাইক</th>
                  <th>অবস্থা</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedBookings.length > 0 ? (
                  sortedBookings.map((b) => (
                    <tr key={b.id}>
                      <td>
                        {new Date(b.createdAt).toLocaleDateString('bn-BD')}
                        {b.no ? (
                          <>
                            <br />
                            <b>{b.no}</b>
                          </>
                        ) : null}
                      </td>
                      <td>
                        {b.name}
                        <br />
                        {b.phone}
                        <br />
                        <span className="br">{b.address || ''}</span>
                        {b.note ? (
                          <>
                            <br />
                            <i className="br">{b.note}</i>
                          </>
                        ) : null}
                        {b.trx ? (
                          <>
                            <br />
                            <span className="tag">বিকাশ</span> TrxID:{' '}
                            <b>{b.trx}</b>
                            <br />
                            প্রেরক: {b.sender} · পাঠিয়েছে: ৳ {bn(b.paid)}
                            {b.price && (b.paid || 0) < b.price ? (
                              <>
                                {' '}
                                <span className="tag no">কম</span>
                              </>
                            ) : null}
                          </>
                        ) : null}
                      </td>
                      <td>
                        <span className="tag">
                          {{service: 'সার্ভিস', part: 'পার্টস', bike: 'বাইক'}[
                            b.type
                          ] || 'বাইক'}
                        </span>
                        <br />
                        {b.bikeName}
                        {b.price ? (
                          <>
                            <br />৳ {bn(b.price)}
                          </>
                        ) : null}
                      </td>
                      <td>{ST[b.status] || b.status}</td>
                      <td>
                        {b.status !== 'confirmed' ? (
                          <>
                            <button
                              type="button"
                              className="btn g s"
                              onClick={() =>
                                handleBookingStatusChange(b, 'confirmed')
                              }
                            >
                              কনফার্ম
                            </button>{' '}
                          </>
                        ) : null}
                        {b.status !== 'cancelled' ? (
                          <>
                            <button
                              type="button"
                              className="btn o s"
                              onClick={() =>
                                handleBookingStatusChange(b, 'cancelled')
                              }
                            >
                              বাতিল
                            </button>{' '}
                          </>
                        ) : null}
                        {b.status === 'confirmed' && b.type !== 'service' ? (
                          <>
                            <button
                              type="button"
                              className="btn s"
                              onClick={() =>
                                b.challanAt
                                  ? setChallanViewBooking(b)
                                  : setChallanFormBooking(b)
                              }
                            >
                              🧾{' '}
                              {b.challanAt ? 'চালান দেখুন' : 'ডেলিভারি চালান'}
                            </button>{' '}
                          </>
                        ) : null}
                        <button
                          type="button"
                          className="btn s"
                          onClick={() =>
                            setConfirmDelete({col: 'bookings', id: b.id})
                          }
                        >
                          ডিলিট
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="em">
                      কোনো বুকিং নেই
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {/* 3. CHALLANS */}
      {tab === 'challans' ? (
        <div className="tw">
          <table className="sr-table">
            <thead>
              <tr>
                <th>চালান নং</th>
                <th>তারিখ</th>
                <th>গ্রাহক</th>
                <th>বাইক / পণ্য</th>
                <th>মূল্য</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {challanBookings.length > 0 ? (
                challanBookings.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <b>
                        DC-{(b.no || b.id || '').replace('BK-', '').slice(-6)}
                      </b>
                      <br />
                      <span className="br">{b.no || ''}</span>
                    </td>
                    <td>
                      {new Date(b.challanAt || b.createdAt).toLocaleDateString(
                        'bn-BD',
                      )}
                    </td>
                    <td>
                      {b.name}
                      <br />
                      {b.phone}
                    </td>
                    <td>
                      {b.bikeName}
                      {b.chassis ? (
                        <>
                          <br />
                          <span className="br">চেসিস: {b.chassis}</span>
                        </>
                      ) : null}
                    </td>
                    <td>{b.price ? `৳ ${bn(b.price)}` : ''}</td>
                    <td>
                      <button
                        type="button"
                        className="btn s"
                        onClick={() => setChallanViewBooking(b)}
                      >
                        👁️ দেখুন
                      </button>{' '}
                      <button
                        type="button"
                        className="btn s"
                        onClick={() => setPrintBooking(b)}
                      >
                        🖨️ প্রিন্ট
                      </button>{' '}
                      <button
                        type="button"
                        className="btn g s"
                        onClick={() => handleDownloadChallanPdf(b)}
                      >
                        ⬇️ PDF
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="em">
                    এখনো কোনো চালান তৈরি হয়নি
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* 4. INQUIRIES */}
      {tab === 'inquiries' ? (
        sortedInquiries.length > 0 ? (
          sortedInquiries.map((i) => (
            <div
              key={i.id}
              className="pn"
              style={{
                cursor: 'pointer',
                opacity:
                  i.status === 'complete' || i.status === 'close' ? 0.7 : 1,
              }}
              onClick={() => setActiveInquiry(i)}
            >
              <b>{i.name}</b> · {i.phone}{' '}
              <span className="br">
                · {new Date(i.createdAt).toLocaleDateString('bn-BD')}
              </span>
              <p style={{margin: '6px 0'}}>{i.msg}</p>
              <span className="tag">{IS[i.status || 'new'] || 'নতুন'}</span>
              {i.comment ? (
                <>
                  {' '}
                  <span className="br">💬 {i.comment}</span>
                </>
              ) : null}{' '}
              {!i.read ? (
                <>
                  <button
                    type="button"
                    className="btn o s"
                    onClick={async (e) => {
                      e.stopPropagation();
                      const updated = await updateInquiry(i, {read: true});
                      onUpdateState.setInquiries((prev) =>
                        prev.map((x) => (x.id === updated.id ? updated : x)),
                      );
                    }}
                  >
                    পড়া হয়েছে
                  </button>{' '}
                </>
              ) : null}
              <a
                className="btn o s"
                href={`tel:${i.phone}`}
                onClick={(e) => e.stopPropagation()}
              >
                কল
              </a>{' '}
              <button
                type="button"
                className="btn s"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmDelete({col: 'inquiries', id: i.id});
                }}
              >
                ডিলিট
              </button>
            </div>
          ))
        ) : (
          <div className="em">কোনো ইনকোয়ারি নেই</div>
        )
      ) : null}

      {/* 5. SPARE PARTS */}
      {tab === 'parts' ? (
        <>
          <div className="pn">
            <h3 style={{marginTop: 0}}>
              {partId ? 'পার্টস আপডেট করুন' : 'নতুন পার্টস যোগ করুন'}
            </h3>
            <form className="sr-form" onSubmit={handleSavePart}>
              <div className="ft">
                <input
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="পার্টসের নাম"
                  required
                />
                <input
                  value={partCode}
                  onChange={(e) => setPartCode(e.target.value)}
                  placeholder="পার্টস কোড (যেমন: BP-1021)"
                />
                <input
                  value={partModel}
                  onChange={(e) => setPartModel(e.target.value)}
                  placeholder="কোন বাইকের (যেমন Pulsar 150)"
                  required
                />
                <input
                  type="number"
                  value={partPrice}
                  onChange={(e) => setPartPrice(e.target.value)}
                  placeholder="দাম (৳)"
                  required
                />
                <select
                  value={partStock}
                  onChange={(e) =>
                    setPartStock(e.target.value === 'no' ? 'no' : 'yes')
                  }
                >
                  <option value="yes">স্টকে আছে</option>
                  <option value="no">স্টকে নেই</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={partDesc}
                onChange={(e) => setPartDesc(e.target.value)}
                placeholder="পার্টসের বিস্তারিত (ঐচ্ছিক) — যেমন: কোন কোন মডেলে লাগে, মান, ওয়ারেন্টি"
              />
              <label>
                ছবি আপলোড
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await compressImage(
                      f,
                      600,
                      'image/jpeg',
                      0.75,
                    );
                    setPartImage(dataUrl);
                  }}
                />
              </label>
              {partImage ? (
                <img
                  src={partImage}
                  alt=""
                  style={{maxWidth: 140, borderRadius: 8}}
                />
              ) : null}
              <div className="row">
                <button className="btn">সংরক্ষণ করুন</button>
                <button
                  type="button"
                  className="btn o"
                  onClick={resetPartForm}
                >
                  রিসেট
                </button>
              </div>
            </form>
          </div>

          <div className="tw">
            <table className="sr-table">
              <thead>
                <tr>
                  <th>ছবি</th>
                  <th>পার্টস</th>
                  <th>কোড</th>
                  <th>দাম</th>
                  <th>স্টক</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {parts.length > 0 ? (
                  parts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <img
                          src={p.image || PH}
                          width={56}
                          alt=""
                          style={{borderRadius: 6}}
                        />
                      </td>
                      <td>
                        {p.name}
                        <br />
                        <span className="br">{p.model}</span>
                      </td>
                      <td>{p.code || ''}</td>
                      <td>৳ {bn(p.price)}</td>
                      <td>{p.stock === 'no' ? 'নেই' : 'আছে'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn o s"
                          onClick={() => {
                            setPartId(p.id);
                            setPartName(p.name);
                            setPartCode(p.code || '');
                            setPartModel(p.model);
                            setPartPrice(String(p.price ?? ''));
                            setPartStock(p.stock === 'no' ? 'no' : 'yes');
                            setPartDesc(p.desc || '');
                            setPartImage(p.image || '');
                            window.scrollTo({top: 0, behavior: 'smooth'});
                          }}
                        >
                          এডিট
                        </button>{' '}
                        <button
                          type="button"
                          className="btn s"
                          onClick={() =>
                            setConfirmDelete({col: 'parts', id: p.id})
                          }
                        >
                          ডিলিট
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="em">
                      কোনো পার্টস নেই
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {/* 6. SERVICE CAMPS */}
      {tab === 'camps' ? (
        <>
          <div className="pn">
            <h3 style={{marginTop: 0}}>নতুন সার্ভিস ক্যাম্প যোগ করুন</h3>
            <form className="sr-form" onSubmit={handleSaveCamp}>
              <div className="ft">
                <input name="title" placeholder="ক্যাম্পের শিরোনাম" required />
                <input name="date" type="date" required />
                <input name="location" placeholder="স্থান" required />
              </div>
              <textarea
                name="note"
                rows={2}
                placeholder="বিস্তারিত (সময়, অফার ইত্যাদি)"
              />
              <label>
                ক্যাম্পের ব্যানার আপলোড (ঐচ্ছিক — কাস্টমাররা দেখতে পাবে)
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    let d = await compressImage(f, 1000, 'image/jpeg', 0.7);
                    if (d.length > 200000)
                      d = await compressImage(f, 800, 'image/jpeg', 0.55);
                    if (d.length > 220000) {
                      onToast('ব্যানারের সাইজ অনেক বড় — ছোট ছবি দিন');
                      e.target.value = '';
                      return;
                    }
                    setCampBanner(d);
                  }}
                />
              </label>
              {campBanner ? (
                <img
                  src={campBanner}
                  alt=""
                  style={{
                    maxWidth: '100%',
                    maxHeight: 180,
                    borderRadius: 8,
                    margin: '6px 0',
                  }}
                />
              ) : null}
              <div className="row">
                <button className="btn">যোগ করুন</button>
              </div>
            </form>
          </div>
          {sortedCamps.length > 0 ? (
            sortedCamps.map((c) => (
              <div className="pn" key={c.id}>
                {c.banner ? (
                  <img
                    src={c.banner}
                    alt=""
                    style={{
                      width: '100%',
                      maxHeight: 200,
                      objectFit: 'cover',
                      borderRadius: 10,
                      marginBottom: 8,
                    }}
                  />
                ) : null}
                <b>{c.title}</b> · {c.date}
                <br />
                📍 {c.location}
                {c.note ? <div className="pl br">{c.note}</div> : null}
                <button
                  type="button"
                  className="btn s"
                  style={{marginTop: 8}}
                  onClick={() => setConfirmDelete({col: 'camps', id: c.id})}
                >
                  ডিলিট
                </button>
              </div>
            ))
          ) : (
            <div className="em">কোনো ক্যাম্প নেই</div>
          )}
        </>
      ) : null}

      {/* 7. BANNERS */}
      {tab === 'banners' ? (
        <>
          <div className="pn">
            <h3 style={{marginTop: 0}}>
              {bannerId
                ? 'ব্যানার / পোস্টার আপডেট করুন'
                : 'নতুন ব্যানার / পোস্টার / বিজ্ঞাপন যোগ করুন'}
            </h3>
            <p className="br">
              নতুন মোটরসাইকেল এলে এখানে পোস্টার দিন — MOTORCYCLE পেজের উপরে
              স্লাইডারে দেখাবে। সুন্দর দেখাতে প্রস্থ-উচ্চতা ১২০০×৫০০ এর মতো
              (চওড়া) ছবি দিন।
            </p>
            <form className="sr-form" onSubmit={handleSaveBanner}>
              <div className="ft">
                <input
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="শিরোনাম (যেমন: নতুন বাইক এসেছে!)"
                />
                <input
                  value={bannerCaption}
                  onChange={(e) => setBannerCaption(e.target.value)}
                  placeholder="ছোট লেখা বা অফার (ঐচ্ছিক)"
                />
                <select
                  value={bannerBikeId}
                  onChange={(e) => setBannerBikeId(e.target.value)}
                >
                  <option value="">কোনো বাইকের সাথে লিংক নয়</option>
                  {bikes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name || b.model}
                    </option>
                  ))}
                </select>
              </div>
              <label>
                ব্যানার / পোস্টারের ছবি আপলোড
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    let d = await compressImage(f, 1200, 'image/jpeg', 0.72);
                    if (d.length > 200000)
                      d = await compressImage(f, 900, 'image/jpeg', 0.6);
                    if (d.length > 220000) {
                      onToast('ছবির সাইজ অনেক বড় — ছোট ছবি দিন');
                      e.target.value = '';
                      return;
                    }
                    setBannerImg(d);
                  }}
                />
              </label>
              {bannerImg ? (
                <img
                  src={bannerImg}
                  alt=""
                  style={{
                    maxWidth: '100%',
                    maxHeight: 200,
                    borderRadius: 8,
                    margin: '6px 0',
                  }}
                />
              ) : null}
              <div className="row">
                <button className="btn">
                  {bannerId ? 'আপডেট করুন' : 'যোগ করুন'}
                </button>
                {bannerId ? (
                  <button
                    type="button"
                    className="btn o"
                    onClick={resetBannerForm}
                  >
                    বাতিল
                  </button>
                ) : null}
              </div>
            </form>
          </div>

          {sortedBanners.length > 0 ? (
            sortedBanners.map((b) => {
              const linked = bikes.find((x) => x.id === b.bikeId);
              return (
                <div className="pn" key={b.id}>
                  <img
                    src={b.image}
                    alt=""
                    style={{
                      width: '100%',
                      maxHeight: 200,
                      objectFit: 'cover',
                      borderRadius: 10,
                      marginBottom: 8,
                    }}
                  />
                  <b>{b.title || '(শিরোনাম নেই)'}</b>{' '}
                  {b.active === false ? (
                    <span className="tag no">লুকানো</span>
                  ) : (
                    <span className="tag ok">চালু</span>
                  )}
                  {b.caption ? <div className="br">{b.caption}</div> : null}
                  {linked ? (
                    <div className="br">
                      🏍️ লিংক: {linked.name || linked.model}
                    </div>
                  ) : null}
                  <div className="row" style={{marginTop: 8}}>
                    <button
                      type="button"
                      className="btn o s"
                      onClick={() => handleEditBanner(b)}
                    >
                      এডিট
                    </button>
                    <button
                      type="button"
                      className="btn o s"
                      onClick={async () => {
                        const updated = await saveBanner({
                          ...b,
                          active: b.active === false,
                        });
                        onUpdateState.setBanners((prev) =>
                          prev.map((x) => (x.id === updated.id ? updated : x)),
                        );
                      }}
                    >
                      {b.active === false ? 'চালু করুন' : 'লুকান'}
                    </button>
                    <button
                      type="button"
                      className="btn s"
                      onClick={() =>
                        setConfirmDelete({col: 'banners', id: b.id})
                      }
                    >
                      ডিলিট
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="em">এখনো কোনো ব্যানার যোগ করা হয়নি</div>
          )}
        </>
      ) : null}

      {/* 7.5. PHOTO GALLERY */}
      {tab === 'gallery' ? (
        <>
          <div className="pn">
            <h3 style={{marginTop: 0}}>
              {galleryId
                ? 'ফটো গ্যালারির ছবি আপডেট করুন'
                : 'ফটো গ্যালারিতে নতুন ছবি যোগ করুন'}
            </h3>
            <p className="br">
              শোরুম, ডেলিভারি বা ইভেন্টের ছবি যোগ করুন — ওয়েবসাইটের{' '}
              <b>PHOTO GALLERY</b> ট্যাবে দেখাবে।
            </p>
            <form className="sr-form" onSubmit={handleSaveGalleryPhoto}>
              <div className="ft">
                <input
                  value={galleryTitle}
                  onChange={(e) => setGalleryTitle(e.target.value)}
                  placeholder="ছবির শিরোনাম (ঐচ্ছিক)"
                />
                <input
                  value={galleryCaption}
                  onChange={(e) => setGalleryCaption(e.target.value)}
                  placeholder="ছোট বিবরণ (ঐচ্ছিক)"
                />
              </div>
              <label>
                ছবি আপলোড করুন
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    let d = await compressImage(f, 1200, 'image/jpeg', 0.72);
                    if (d.length > 200000)
                      d = await compressImage(f, 900, 'image/jpeg', 0.6);
                    if (d.length > 220000) {
                      onToast('ছবির সাইজ অনেক বড় — ছোট ছবি দিন');
                      e.target.value = '';
                      return;
                    }
                    setGalleryImg(d);
                  }}
                />
              </label>
              {galleryImg ? (
                <img
                  src={galleryImg}
                  alt=""
                  style={{
                    maxWidth: '100%',
                    maxHeight: 220,
                    borderRadius: 8,
                    margin: '6px 0',
                  }}
                />
              ) : null}
              <div className="row">
                <button className="btn">
                  {galleryId ? 'আপডেট করুন' : 'যোগ করুন'}
                </button>
                {galleryId ? (
                  <button
                    type="button"
                    className="btn o"
                    onClick={resetGalleryForm}
                  >
                    বাতিল
                  </button>
                ) : null}
              </div>
            </form>
          </div>

          {sortedGalleryPhotos.length > 0 ? (
            <div className="gallery-grid" style={{paddingTop: 4}}>
              {sortedGalleryPhotos.map((g) => (
                <div className="pn" key={g.id} style={{marginBottom: 0}}>
                  <img
                    src={g.image}
                    alt={g.title || ''}
                    style={{
                      width: '100%',
                      aspectRatio: '4/3',
                      objectFit: 'cover',
                      borderRadius: 10,
                      marginBottom: 8,
                    }}
                  />
                  <b>{g.title || '(শিরোনাম নেই)'}</b>
                  {g.caption ? <div className="br">{g.caption}</div> : null}
                  <div className="row" style={{marginTop: 8}}>
                    <button
                      type="button"
                      className="btn o s"
                      onClick={() => handleEditGalleryPhoto(g)}
                    >
                      এডিট
                    </button>
                    <button
                      type="button"
                      className="btn s"
                      onClick={() =>
                        setConfirmDelete({col: 'gallery', id: g.id})
                      }
                    >
                      ডিলিট
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="em">গ্যালারিতে এখনো কোনো ছবি যোগ করা হয়নি</div>
          )}
        </>
      ) : null}

      {/* 8. REVIEWS */}
      {tab === 'reviews' ? (
        <>
          {sortedRevq.length > 0 ? (
            <div className="pn" style={{borderColor: 'var(--ac)'}}>
              <h3 style={{marginTop: 0}}>
                🔔 গ্রাহকের পাঠানো মতামত — অনুমোদনের অপেক্ষায় (
                {sortedRevq.length})
              </h3>
              {sortedRevq.map((r) => (
                <div className="pn" key={r.id}>
                  <span style={{color: '#f5a524'}}>
                    {'★'.repeat(r.rating || 5)}
                  </span>{' '}
                  <b>{r.name}</b>{' '}
                  <span className="br">
                    · {new Date(r.createdAt).toLocaleDateString('bn-BD')}
                  </span>
                  <p style={{margin: '6px 0'}}>{r.text}</p>
                  <button
                    type="button"
                    className="btn g s"
                    onClick={async () => {
                      const approved = await approvePendingReview(r);
                      onUpdateState.setRevq((prev) =>
                        prev.filter((x) => x.id !== r.id),
                      );
                      onUpdateState.setReviews((prev) => [...prev, approved]);
                      onToast('মতামত অনুমোদিত হয়েছে');
                    }}
                  >
                    ✅ অনুমোদন (সাইটে দেখান)
                  </button>{' '}
                  <button
                    type="button"
                    className="btn s"
                    onClick={() => setConfirmDelete({col: 'revq', id: r.id})}
                  >
                    মুছুন
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="pn">
            <h3 style={{marginTop: 0}}>নতুন গ্রাহক মতামত যোগ করুন</h3>
            <form
              className="sr-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                const saved = await saveReview({
                  name: String(fd.get('name') || ''),
                  text: String(fd.get('text') || ''),
                  rating: Number(fd.get('rating') || 5),
                });
                onUpdateState.setReviews((prev) => [...prev, saved]);
                form.reset();
                onToast('মতামত যোগ হয়েছে');
              }}
            >
              <div className="ft">
                <input name="name" placeholder="গ্রাহকের নাম" required />
                <select name="rating" defaultValue="5">
                  <option value="5">★★★★★ (৫)</option>
                  <option value="4">★★★★ (৪)</option>
                  <option value="3">★★★ (৩)</option>
                  <option value="2">★★ (২)</option>
                  <option value="1">★ (১)</option>
                </select>
              </div>
              <textarea
                name="text"
                rows={3}
                placeholder="গ্রাহকের মতামত"
                required
              />
              <div className="row">
                <button className="btn">যোগ করুন</button>
              </div>
            </form>
          </div>

          {sortedReviews.length > 0 ? (
            sortedReviews.map((r) => (
              <div className="pn" key={r.id}>
                <span style={{color: '#f5a524'}}>
                  {'★'.repeat(r.rating || 5)}
                </span>{' '}
                <b>{r.name}</b>
                <p style={{margin: '6px 0'}}>{r.text}</p>
                <button
                  type="button"
                  className="btn s"
                  onClick={() => setConfirmDelete({col: 'reviews', id: r.id})}
                >
                  ডিলিট
                </button>
              </div>
            ))
          ) : (
            <div className="em">এখনো কোনো মতামত যোগ করা হয়নি</div>
          )}
        </>
      ) : null}

      {/* 9. EMI & TEST RIDE */}
      {tab === 'emi' ? (
        <div className="pn">
          <h3 style={{marginTop: 0}}>
            💰 বাকি ও কিস্তি ক্যালকুলেটর (বাইকের বিস্তারিতে)
          </h3>
          <p className="br">
            আপনার শোরুমের নিয়ম: সর্বোচ্চ বাকির পরিমাণ, সর্বোচ্চ কত মাস সময়,
            মাসিক ব্যাংক ইন্টারেস্ট ও কত মাস পর্যন্ত ইন্টারেস্ট ছাড়। ইন্টারেস্ট
            = বাকির পরিমাণ × হার × যত মাস সময় নেবে (১ মাস বা ছাড়ের মধ্যে শোধ
            করলে ইন্টারেস্ট নেই)। কিস্তি = (বাকি + ইন্টারেস্ট) ÷ মাস।
          </p>
          <form className="sr-form" onSubmit={handleSaveEmiSettings}>
            <label>
              ক্যালকুলেটর দেখান?
              <select
                name="emiOn"
                defaultValue={settings.emiOn !== '0' ? '1' : '0'}
              >
                <option value="1">হ্যাঁ — দেখান</option>
                <option value="0">না — লুকিয়ে রাখুন</option>
              </select>
            </label>
            <div className="ft">
              <label>
                সর্বোচ্চ বাকি (৳)
                <input
                  name="crMax"
                  type="number"
                  min={0}
                  defaultValue={settings.crMax ?? 60000}
                />
              </label>
              <label>
                সর্বোচ্চ সময় (মাস)
                <input
                  name="crMonths"
                  type="number"
                  min={1}
                  max={60}
                  defaultValue={settings.crMonths ?? 6}
                />
              </label>
              <label>
                মাসিক ইন্টারেস্ট (%)
                <input
                  name="crRate"
                  type="number"
                  min={0}
                  step="0.1"
                  defaultValue={settings.crRate ?? 2}
                />
              </label>
              <label>
                ইন্টারেস্ট ছাড় (কত মাসের মধ্যে শোধ করলে)
                <input
                  name="crFree"
                  type="number"
                  min={0}
                  max={12}
                  defaultValue={settings.crFree ?? 1}
                />
              </label>
            </div>
            <label>
              ক্যালকুলেটরের নিচের নোট (ফাঁকা রাখলে নিয়মের ডিফল্ট লেখা)
              <input name="emiNote" defaultValue={settings.emiNote || ''} />
            </label>
            <h3 style={{margin: '16px 0 0'}}>🏍️ টেস্ট রাইড অপশন</h3>
            <label>
              বাইকের বিস্তারিতে &quot;টেস্ট রাইড&quot; বাটন
              <select
                name="trOn"
                defaultValue={settings.trOn !== '0' ? '1' : '0'}
              >
                <option value="1">দেখান</option>
                <option value="0">লুকিয়ে রাখুন (হাইড)</option>
              </select>
            </label>
            <div className="row">
              <button className="btn">সংরক্ষণ করুন</button>
            </div>
          </form>
        </div>
      ) : null}

      {/* 10. BRTA */}
      {tab === 'brta' ? (
        <div className="pn">
          <h3 style={{marginTop: 0}}>📄 BRTA ডকুমেন্ট পেজ এডিট করুন</h3>
          <p className="br">
            প্রতিটি সেকশনের শিরোনাম ও ধাপগুলো বদলানো যাবে। ধাপগুলো এক লাইনে
            একটি করে লিখুন। লেখায় https:// দিয়ে লিংক দিলে নিজে থেকে
            ক্লিকযোগ্য হবে।
          </p>
          <form
            className="sr-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const filtered: BrtaDoc = {
                title: brtaDraft.title,
                note: brtaDraft.note,
                secs: brtaDraft.secs.filter(
                  (x) => x.t.trim() || x.items.length > 0,
                ),
              };
              const updated = await saveSettings({
                ...settings,
                brta: filtered,
              });
              onUpdateState.setSettings(updated);
              onToast('BRTA তথ্য সংরক্ষিত হয়েছে');
            }}
          >
            <label>
              পেজের শিরোনাম
              <input
                value={brtaDraft.title}
                onChange={(e) =>
                  setBrtaDraft({...brtaDraft, title: e.target.value})
                }
              />
            </label>
            {brtaDraft.secs.map((sec, idx) => (
              <div className="pn" style={{margin: '12px 0'}} key={idx}>
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    marginBottom: 8,
                  }}
                >
                  <b>সেকশন {idx + 1}</b>
                  <span className="sp" />
                  <button
                    type="button"
                    className="btn o s"
                    onClick={() => {
                      if (idx === 0) return;
                      const secs = [...brtaDraft.secs];
                      [secs[idx - 1], secs[idx]] = [secs[idx], secs[idx - 1]];
                      setBrtaDraft({...brtaDraft, secs});
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn o s"
                    onClick={() => {
                      if (idx === brtaDraft.secs.length - 1) return;
                      const secs = [...brtaDraft.secs];
                      [secs[idx + 1], secs[idx]] = [secs[idx], secs[idx + 1]];
                      setBrtaDraft({...brtaDraft, secs});
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn s"
                    onClick={() =>
                      setBrtaDraft({
                        ...brtaDraft,
                        secs: brtaDraft.secs.filter((_, j) => j !== idx),
                      })
                    }
                  >
                    মুছুন
                  </button>
                </div>
                <input
                  placeholder="সেকশনের শিরোনাম"
                  style={{marginBottom: 8}}
                  value={sec.t}
                  onChange={(e) => {
                    const secs = [...brtaDraft.secs];
                    secs[idx] = {...secs[idx], t: e.target.value};
                    setBrtaDraft({...brtaDraft, secs});
                  }}
                />
                <textarea
                  rows={6}
                  placeholder="ধাপগুলো (এক লাইনে একটি)"
                  value={sec.items.join('\n')}
                  onChange={(e) => {
                    const secs = [...brtaDraft.secs];
                    secs[idx] = {
                      ...secs[idx],
                      items: e.target.value.split('\n'),
                    };
                    setBrtaDraft({...brtaDraft, secs});
                  }}
                />
              </div>
            ))}
            <label>
              নিচের নোট
              <textarea
                rows={3}
                value={brtaDraft.note}
                onChange={(e) =>
                  setBrtaDraft({...brtaDraft, note: e.target.value})
                }
              />
            </label>
            <div className="row" style={{flexWrap: 'wrap'}}>
              <button className="btn">সংরক্ষণ করুন</button>
              <button
                type="button"
                className="btn o"
                onClick={() =>
                  setBrtaDraft({
                    ...brtaDraft,
                    secs: [...brtaDraft.secs, {t: '', items: []}],
                  })
                }
              >
                + নতুন সেকশন
              </button>
              <button
                type="button"
                className="btn o"
                onClick={() => {
                  setBrtaDraft(JSON.parse(JSON.stringify(BR0)));
                  onToast(
                    'ডিফল্ট লেখা লোড হয়েছে — "সংরক্ষণ করুন" চাপলে কার্যকর হবে',
                  );
                }}
              >
                ডিফল্ট লেখা লোড করুন
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* 11. TICKER */}
      {tab === 'ticker' ? (
        <div className="pn">
          <h3 style={{marginTop: 0}}>📢 রুলিং টেক্সট</h3>
          <p className="br">
            ওয়েবসাইটের একদম নিচে স্ক্রিনে আটকানো বারে এই লেখা সব সময় ডান
            থেকে বামে চলবে — ওয়েবসাইট উপর-নিচে স্ক্রল করলেও বারটি নিচেই থাকবে।
          </p>
          <form
            className="sr-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const updated = await saveSettings({
                ...settings,
                ticker: tickerDraft.trim(),
                tickerSpeed: tickerSpeedDraft,
              });
              onUpdateState.setSettings(updated);
              onToast('রুলিং টেক্সট সংরক্ষিত হয়েছে');
            }}
          >
            <textarea
              rows={3}
              value={tickerDraft}
              onChange={(e) => setTickerDraft(e.target.value)}
              placeholder="এখানে লিখুন (অফার, ঘোষণা, যোগাযোগ ইত্যাদি)"
            />
            <label>
              চলার গতি
              <select
                value={tickerSpeedDraft}
                onChange={(e) =>
                  setTickerSpeedDraft(e.target.value as 's' | 'm' | 'f')
                }
              >
                <option value="s">ধীর</option>
                <option value="m">মাঝারি</option>
                <option value="f">দ্রুত</option>
              </select>
            </label>
            <div className="row" style={{flexWrap: 'wrap'}}>
              <button className="btn">সংরক্ষণ করুন</button>
              <button
                type="button"
                className="btn o"
                onClick={async () => {
                  const updated = await saveSettings({
                    ...settings,
                    ticker: TK0,
                  });
                  onUpdateState.setSettings(updated);
                  setTickerDraft(TK0);
                  onToast('ডিফল্ট লেখা বসানো হয়েছে');
                }}
              >
                ডিফল্ট লেখা
              </button>
              <button
                type="button"
                className="btn o"
                onClick={async () => {
                  const updated = await saveSettings({
                    ...settings,
                    ticker: '',
                  });
                  onUpdateState.setSettings(updated);
                  setTickerDraft('');
                  onToast('রুলিং টেক্সট বন্ধ করা হয়েছে');
                }}
              >
                বন্ধ করুন
              </button>
            </div>
          </form>
          <div className="br" style={{margin: '14px 0 6px'}}>
            বর্তমান প্রিভিউ:
          </div>
          {tickerDraft.trim() ? (
            <MarqueeBar
              text={tickerDraft}
              speed={tickerSpeedDraft}
              preview
            />
          ) : (
            <div className="em">রুলিং টেক্সট বন্ধ আছে</div>
          )}
        </div>
      ) : null}

      {/* 12. SETTINGS */}
      {tab === 'settings' ? (
        <>
          <div className="pn">
            <form className="sr-form" onSubmit={handleSaveSettings}>
              <div className="ft">
                <label>
                  শোরুমের নাম
                  <input name="name" defaultValue={settings.name || ''} />
                </label>
                <label>
                  ট্যাগলাইন
                  <input name="tagline" defaultValue={settings.tagline || ''} />
                </label>
                <label>
                  ফোন নম্বর
                  <input name="phone" defaultValue={settings.phone || ''} />
                </label>
                <label>
                  WhatsApp নম্বর (দেশের কোডসহ, যেমন 8801XXXXXXXXX)
                  <input
                    name="whatsapp"
                    defaultValue={settings.whatsapp || ''}
                  />
                </label>
                <label>
                  ঠিকানা
                  <input name="address" defaultValue={settings.address || ''} />
                </label>
                <label>
                  খোলার সময় (যেমন: শনি–বৃহস্পতি সকাল ৯টা – রাত ৮টা)
                  <input name="hours" defaultValue={settings.hours || ''} />
                </label>
                <label>
                  হেডারের ব্যাজ লেখা (ফাঁকা রাখলে দেখাবে না)
                  <input
                    name="badge"
                    defaultValue={
                      settings.badge == null ? BD0 : settings.badge
                    }
                  />
                </label>
                <label>
                  বিকাশ নাম্বার (পেমেন্ট গ্রহণের জন্য)
                  <input name="bkash" defaultValue={settings.bkash || ''} />
                </label>
                <label>
                  বিকাশ টাইপ (যেমন: পার্সোনাল / এজেন্ট)
                  <input
                    name="bkashType"
                    defaultValue={settings.bkashType || ''}
                  />
                </label>
                <label>
                  Facebook লিংক (https://...)
                  <input
                    name="facebook"
                    defaultValue={settings.facebook || ''}
                  />
                </label>
                <label>
                  YouTube লিংক
                  <input name="youtube" defaultValue={settings.youtube || ''} />
                </label>
                <label>
                  Instagram লিংক
                  <input
                    name="instagram"
                    defaultValue={settings.instagram || ''}
                  />
                </label>
                <label>
                  TikTok লিংক
                  <input name="tiktok" defaultValue={settings.tiktok || ''} />
                </label>
              </div>
              <label>
                সার্ভিস তথ্য (কখন সার্ভিস করাবেন)
                <textarea
                  name="serviceInfo"
                  rows={4}
                  defaultValue={settings.serviceInfo || SI0}
                />
              </label>
              <label>
                ওয়ারেন্টি তথ্য
                <textarea
                  name="warrantyInfo"
                  rows={4}
                  defaultValue={settings.warrantyInfo || WI0}
                />
              </label>
              <label>
                লোগো আপলোড
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await compressImage(
                      f,
                      200,
                      'image/png',
                      0.85,
                    );
                    setSettingsLogo(dataUrl);
                  }}
                />
              </label>
              {settingsLogo ? (
                <img src={settingsLogo} alt="" style={{height: 50, width: 'auto'}} />
              ) : null}
              <button className="btn">সেটিংস সংরক্ষণ করুন</button>
            </form>
          </div>

          <div className="pn">
            <h3 style={{marginTop: 0}}>🔒 পাসওয়ার্ড পরিবর্তন</h3>
            <form className="sr-form" onSubmit={handleFirebasePasswordChange}>
              <div className="ft">
                <input
                  type="password"
                  name="cur"
                  placeholder="বর্তমান পাসওয়ার্ড"
                  required
                />
                <input
                  type="password"
                  name="n1"
                  placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                  required
                />
                <input
                  type="password"
                  name="n2"
                  placeholder="নতুন পাসওয়ার্ড আবার লিখুন"
                  required
                />
              </div>
              <div className="row">
                <button className="btn">পাসওয়ার্ড বদলান</button>
                <button type="button" className="btn o" onClick={onLogout}>
                  লগআউট
                </button>
              </div>
            </form>
          </div>

          <div className="pn">
            <h3 style={{marginTop: 0}}>🛡️ Firestore Rules (Firebase Console)</h3>
            <p className="br" style={{marginTop: 0}}>
              কোনো নতুন ফিচার (যেমন বাইক সিরিয়াল <code>order</code>) যোগ হলে
              Firebase Console (<code>bjaja-motors</code>) → Firestore Database →{' '}
              <b>Rules</b>-এ গিয়ে নিচের বাটন থেকে সর্বশেষ Rules কপি করে{' '}
              <b>Publish</b> করুন।
            </p>
            <button
              type="button"
              className="btn s"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(firestoreRulesText)
                  .then(() => onToast('সর্বশেষ Firestore Rules কপি হয়েছে'), () => {});
              }}
            >
              📋 সর্বশেষ Firestore Rules কপি করুন
            </button>
          </div>
        </>
      ) : null}

      {/* Delete Confirmation Modal */}
      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <h3 style={{marginTop: 0}}>🗑️ ডিলিট করবেন?</h3>
        <p>এটি মুছে ফেললে আর ফেরত পাওয়া যাবে না।</p>
        <div className="row">
          <button
            type="button"
            className="btn o"
            onClick={() => setConfirmDelete(null)}
          >
            বাতিল
          </button>
          <button type="button" className="btn" onClick={handleConfirmDelete}>
            হ্যাঁ, ডিলিট করুন
          </button>
        </div>
      </Modal>

      {/* Challan Form Modal */}
      <Modal
        open={!!challanFormBooking}
        onClose={() => setChallanFormBooking(null)}
      >
        {challanFormBooking ? (
          <>
            <h3 style={{marginTop: 0}}>
              🧾 ডেলিভারি চালান — {challanFormBooking.no || ''}
            </h3>
            <form className="sr-form" onSubmit={handleSaveChallan}>
              {!challanFormBooking.type ||
              challanFormBooking.type === 'bike' ? (
                <div className="ft">
                  <input
                    name="chassis"
                    placeholder="চেসিস নাম্বার"
                    defaultValue={challanFormBooking.chassis || ''}
                  />
                  <input
                    name="engine"
                    placeholder="ইঞ্জিন নাম্বার"
                    defaultValue={challanFormBooking.engine || ''}
                  />
                  <input
                    name="color"
                    placeholder="রং"
                    defaultValue={challanFormBooking.color || ''}
                  />
                </div>
              ) : null}
              <input
                name="dnote"
                placeholder="চালানে অতিরিক্ত নোট (ঐচ্ছিক)"
                defaultValue={challanFormBooking.dnote || ''}
              />
              <div className="row">
                <button
                  type="button"
                  className="btn o"
                  onClick={() => setChallanFormBooking(null)}
                >
                  বাতিল
                </button>
                <button className="btn">চালান তৈরি করুন</button>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      {/* Challan View Modal */}
      <Modal
        open={!!challanViewBooking}
        onClose={() => setChallanViewBooking(null)}
        wide
      >
        {challanViewBooking ? (
          <>
            <h3 style={{marginTop: 0}}>🧾 চালান রিপোর্ট</h3>
            <div className="chl" style={{overflow: 'auto'}}>
              <div ref={pdfTempRef}>
                <ChallanContent
                  booking={challanViewBooking}
                  settings={settings}
                />
              </div>
            </div>
            <div className="row" style={{flexWrap: 'wrap', marginTop: 12}}>
              <button
                type="button"
                className="btn o"
                onClick={() => setChallanViewBooking(null)}
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const target = challanViewBooking;
                  setChallanViewBooking(null);
                  setPrintBooking(target);
                }}
              >
                🖨️ প্রিন্ট
              </button>
              <button
                type="button"
                className="btn g"
                onClick={() => handleDownloadChallanPdf(challanViewBooking)}
              >
                ⬇️ PDF ডাউনলোড
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Inquiry Detail & Comment History Modal */}
      <Modal open={!!activeInquiry} onClose={() => setActiveInquiry(null)}>
        {activeInquiry ? (
          <>
            <h3 style={{marginTop: 0}}>ইনকোয়ারি — {activeInquiry.name}</h3>
            <p className="br" style={{margin: 0}}>
              📞 {activeInquiry.phone} ·{' '}
              {new Date(activeInquiry.createdAt).toLocaleDateString('bn-BD')}
            </p>
            <p
              className="pl"
              style={{
                background: 'var(--bg)',
                padding: 10,
                borderRadius: 8,
              }}
            >
              {activeInquiry.msg}
            </p>
            <form className="sr-form" onSubmit={handleSaveInquiryUpdate}>
              <label>
                তারিখ
                <input
                  type="date"
                  name="date"
                  defaultValue={new Date(
                    Date.now() - new Date().getTimezoneOffset() * 6e4,
                  )
                    .toISOString()
                    .slice(0, 10)}
                  required
                />
              </label>
              <label>
                কমেন্ট
                <textarea
                  name="comment"
                  rows={3}
                  required
                  placeholder="এখানে কমেন্ট লিখুন..."
                />
              </label>
              <label>
                স্ট্যাটাস
                <select
                  name="status"
                  defaultValue={
                    activeInquiry.status && activeInquiry.status !== 'new'
                      ? activeInquiry.status
                      : 'processing'
                  }
                >
                  <option value="processing">প্রসেসিং (Processing)</option>
                  <option value="complete">সম্পন্ন (Complete)</option>
                  <option value="close">বন্ধ (Close)</option>
                </select>
              </label>
              <div className="row">
                <button
                  type="button"
                  className="btn o"
                  onClick={() => setActiveInquiry(null)}
                >
                  বাতিল
                </button>
                <button className="btn">সেভ করুন</button>
              </div>
            </form>

            {(() => {
              const hist = activeInquiry.history?.length
                ? activeInquiry.history
                : activeInquiry.comment
                  ? [
                      {
                        date: activeInquiry.date || '',
                        comment: activeInquiry.comment,
                        status: activeInquiry.status,
                        at: activeInquiry.createdAt,
                      },
                    ]
                  : [];
              return (
                <>
                  <h4 style={{margin: '18px 0 6px'}}>
                    কমেন্ট লিস্ট ({hist.length})
                  </h4>
                  {hist.length > 0 ? (
                    <div className="tw">
                      <table className="sr-table">
                        <thead>
                          <tr>
                            <th>ক্রম</th>
                            <th>তারিখ</th>
                            <th>কমেন্ট</th>
                            <th>স্ট্যাটাস</th>
                          </tr>
                        </thead>
                        <tbody>
                          {hist.map((x, n) => (
                            <tr key={n}>
                              <td>{bn(n + 1)}</td>
                              <td>{x.date}</td>
                              <td className="pl">{x.comment}</td>
                              <td>{IS[x.status] || ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="br">এখনো কোনো কমেন্ট নেই।</p>
                  )}
                </>
              );
            })()}
          </>
        ) : null}
      </Modal>

      {/* Hidden Print Target */}
      {printBooking ? (
        <div id="prt" className="chl">
          <ChallanContent booking={printBooking} settings={settings} />
        </div>
      ) : null}
    </div>
  );
}
