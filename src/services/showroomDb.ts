import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import type {
  Banner,
  Bike,
  Booking,
  BookingStatusDoc,
  BrtaDoc,
  Camp,
  GalleryPhoto,
  Inquiry,
  Part,
  Review,
  ShowroomSettings,
} from '../types';

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const bn = (n?: number | string | null) =>
  Number(n || 0).toLocaleString('bn-BD');

export function toMillis(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as {toMillis: () => number}).toMillis === 'function') {
    return (val as {toMillis: () => number}).toMillis();
  }
  return Date.now();
}

export function cleanObj<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function normalizeTrx(raw: string): string {
  return raw.trim().replace(/[^A-Za-z0-9_-]/g, '').toUpperCase();
}

export function compressImage(
  file: File,
  max: number,
  type: string,
  quality = 0.75,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Image load failed'));
      image.onload = () => {
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        }
        resolve(canvas.toDataURL(type, quality));
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function parseGallery(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string');
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parseBrta(raw: unknown): BrtaDoc | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.secs)) return parsed as BrtaDoc;
    } catch {
      return undefined;
    }
  }
  if (typeof raw === 'object' && raw !== null && 'secs' in raw && Array.isArray((raw as BrtaDoc).secs)) {
    return raw as BrtaDoc;
  }
  return undefined;
}

export interface PublicData {
  bikes: Bike[];
  parts: Part[];
  camps: Camp[];
  banners: Banner[];
  galleryPhotos: GalleryPhoto[];
  reviews: Review[];
  settings: ShowroomSettings;
}

export interface AdminData {
  bookings: Booking[];
  inquiries: Inquiry[];
  revq: Review[];
}

export async function loadPublicData(): Promise<PublicData> {
  let settings: ShowroomSettings = {};
  try {
    const sSnap = await getDoc(doc(db, 'settings', 'main'));
    if (sSnap.exists()) {
      const data = sSnap.data();
      settings = {
        ...data,
        brta: parseBrta(data.brta),
      } as ShowroomSettings;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/main');
  }

  const fetchList = async (colName: string) => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(200)));
      return snap.docs.map((d) => ({...d.data(), id: d.id}));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const fetchOptionalList = async (colName: string) => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(200)));
      return snap.docs.map((d) => ({...d.data(), id: d.id}));
    } catch {
      return [];
    }
  };

  const [rawBikes, rawParts, rawCamps, rawBanners, rawGallery, rawReviews] = await Promise.all([
    fetchList('bikes'),
    fetchList('parts'),
    fetchList('camps'),
    fetchList('banners'),
    fetchOptionalList('gallery'),
    fetchList('reviews'),
  ]);

  return {
    bikes: sortBikes(
      rawBikes.map((b: Record<string, unknown>) => {
        const parsed = extractBikeFeaturesAndOldPrice(b.features, b.oldPrice);
        return {
          id: String(b.id),
          name: String(b.name || ''),
          model: String(b.model || ''),
          brand: b.brand ? String(b.brand) : '',
          price: Number(b.price || 0),
          oldPrice: parsed.oldPrice,
          cc: b.cc ? String(b.cc) : '',
          mileage: b.mileage ? String(b.mileage) : '',
          color: b.color ? String(b.color) : '',
          features: parsed.features,
          stock: b.stock === 'no' ? 'no' : 'yes',
          hl: b.hl ? String(b.hl) : '',
          image: b.image ? String(b.image) : '',
          gallery: parseGallery(b.gallery),
          order: typeof b.order === 'number' ? b.order : undefined,
        };
      }),
    ),
    parts: rawParts.map((p: Record<string, unknown>) => ({
      id: String(p.id),
      name: String(p.name || ''),
      code: p.code ? String(p.code) : '',
      model: String(p.model || ''),
      price: Number(p.price || 0),
      stock: p.stock === 'no' ? 'no' : 'yes',
      desc: p.desc ? String(p.desc) : '',
      image: p.image ? String(p.image) : '',
    })),
    camps: rawCamps.map((c: Record<string, unknown>) => ({
      id: String(c.id),
      title: String(c.title || ''),
      date: String(c.date || ''),
      location: String(c.location || ''),
      note: c.note ? String(c.note) : '',
      banner: c.banner ? String(c.banner) : '',
    })),
    banners: rawBanners
      .filter((b: Record<string, unknown>) => String(b.bikeId || '') !== '__gallery__')
      .map((b: Record<string, unknown>) => ({
        id: String(b.id),
        image: String(b.image || ''),
        title: b.title ? String(b.title) : '',
        caption: b.caption ? String(b.caption) : '',
        bikeId: b.bikeId ? String(b.bikeId) : '',
        active: b.active !== false,
        createdAt: toMillis(b.createdAt),
      })),
    galleryPhotos: [
      ...rawGallery.map((g: Record<string, unknown>) => ({
        id: String(g.id),
        image: String(g.image || ''),
        title: g.title ? String(g.title) : '',
        caption: g.caption ? String(g.caption) : '',
        createdAt: toMillis(g.createdAt),
        source: 'gallery' as const,
      })),
      ...rawBanners
        .filter((b: Record<string, unknown>) => String(b.bikeId || '') === '__gallery__')
        .map((b: Record<string, unknown>) => ({
          id: String(b.id),
          image: String(b.image || ''),
          title: b.title ? String(b.title) : '',
          caption: b.caption ? String(b.caption) : '',
          createdAt: toMillis(b.createdAt),
          source: 'banner' as const,
        })),
    ].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    reviews: rawReviews.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      name: String(r.name || ''),
      text: String(r.text || ''),
      rating: Number(r.rating || 5),
      createdAt: toMillis(r.createdAt),
    })),
    settings,
  };
}

export async function checkIsAdmin(
  userId: string,
  email?: string | null,
  emailVerified?: boolean,
): Promise<boolean> {
  if (email === 'shahinv163@gmail.com' && emailVerified) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', userId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function loadAdminData(): Promise<AdminData> {
  const fetchAdminList = async (colName: string) => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(300)));
      return snap.docs.map((d) => ({...d.data(), id: d.id}));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [rawBookings, rawInquiries, rawRevq] = await Promise.all([
    fetchAdminList('bookings'),
    fetchAdminList('inquiries'),
    fetchAdminList('revq'),
  ]);

  return {
    bookings: rawBookings.map((b: Record<string, unknown>) => ({
      id: String(b.id),
      no: b.no ? String(b.no) : undefined,
      type: (b.type === 'part' || b.type === 'service' ? b.type : 'bike') as Booking['type'],
      name: String(b.name || ''),
      phone: String(b.phone || ''),
      address: b.address ? String(b.address) : undefined,
      note: b.note ? String(b.note) : undefined,
      bikeId: b.bikeId ? String(b.bikeId) : undefined,
      bikeName: String(b.bikeName || ''),
      price: typeof b.price === 'number' ? b.price : undefined,
      trx: b.trx ? String(b.trx) : undefined,
      sender: b.sender ? String(b.sender) : undefined,
      paid: typeof b.paid === 'number' ? b.paid : undefined,
      status: (b.status === 'confirmed' || b.status === 'cancelled'
        ? b.status
        : 'pending') as Booking['status'],
      chassis: b.chassis ? String(b.chassis) : undefined,
      engine: b.engine ? String(b.engine) : undefined,
      color: b.color ? String(b.color) : undefined,
      dnote: b.dnote ? String(b.dnote) : undefined,
      challanAt: b.challanAt ? toMillis(b.challanAt) : undefined,
      createdAt: toMillis(b.createdAt),
    })),
    inquiries: rawInquiries.map((i: Record<string, unknown>) => ({
      id: String(i.id),
      name: String(i.name || ''),
      phone: String(i.phone || ''),
      msg: String(i.msg || ''),
      read: Boolean(i.read),
      status: (i.status === 'processing' ||
      i.status === 'complete' ||
      i.status === 'close'
        ? i.status
        : 'new') as Inquiry['status'],
      date: i.date ? String(i.date) : undefined,
      comment: i.comment ? String(i.comment) : undefined,
      history: Array.isArray(i.history) ? (i.history as Inquiry['history']) : undefined,
      createdAt: toMillis(i.createdAt),
    })),
    revq: rawRevq.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      name: String(r.name || ''),
      text: String(r.text || ''),
      rating: Number(r.rating || 5),
      createdAt: toMillis(r.createdAt),
    })),
  };
}

const OLD_PRICE_MARKER_RE = /\n?__OLD_PRICE__:(\d+)\s*$/;

function extractBikeFeaturesAndOldPrice(
  rawFeatures: unknown,
  rawOldPrice: unknown,
): {features: string; oldPrice?: number} {
  const featStr = rawFeatures ? String(rawFeatures) : '';
  const match = featStr.match(OLD_PRICE_MARKER_RE);
  const strippedFeatures = match
    ? featStr.replace(OLD_PRICE_MARKER_RE, '')
    : featStr;
  const numericOldPrice =
    typeof rawOldPrice === 'number' && rawOldPrice > 0
      ? rawOldPrice
      : match
        ? Number(match[1])
        : undefined;
  return {
    features: strippedFeatures,
    oldPrice:
      numericOldPrice &&
      Number.isFinite(numericOldPrice) &&
      numericOldPrice > 0
        ? numericOldPrice
        : undefined,
  };
}

function encodeLegacyOldPriceInFeatures(
  features: string,
  oldPrice?: number,
): string {
  const clean = features.replace(OLD_PRICE_MARKER_RE, '').trimEnd();
  if (!oldPrice || oldPrice <= 0) return clean.slice(0, 4000);
  const marker = `__OLD_PRICE__:${Math.round(oldPrice)}`;
  const maxBase = 4000 - marker.length - 1;
  const base = clean.slice(0, Math.max(0, maxBase));
  return base ? `${base}\n${marker}` : marker;
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  );
}

function buildBikePayload(
  bike: Omit<Bike, 'id'> & {id?: string; order?: number},
  useLegacyOldPriceFallback: boolean,
) {
  const cleanOldPrice =
    typeof bike.oldPrice === 'number' &&
    !Number.isNaN(bike.oldPrice) &&
    bike.oldPrice > 0
      ? Math.min(100000000, Math.round(bike.oldPrice))
      : undefined;
  const cleanFeatures = (bike.features || '')
    .replace(OLD_PRICE_MARKER_RE, '')
    .slice(0, 4000);
  const featuresField =
    useLegacyOldPriceFallback && cleanOldPrice !== undefined
      ? encodeLegacyOldPriceInFeatures(cleanFeatures, cleanOldPrice)
      : cleanFeatures;

  return {
    cleanOldPrice,
    cleanFeatures,
    payload: cleanObj({
      name: (bike.name || bike.model || 'Motorcycle').trim().slice(0, 120),
      model: (bike.model || bike.name || 'General').trim().slice(0, 120),
      brand: (bike.brand?.trim() || '').slice(0, 120),
      price: Math.min(100000000, Math.max(0, Number(bike.price || 0))),
      oldPrice: useLegacyOldPriceFallback ? undefined : cleanOldPrice,
      cc: (bike.cc?.trim() || '').slice(0, 40),
      mileage: (bike.mileage?.trim() || '').slice(0, 40),
      color: (bike.color?.trim() || '').slice(0, 80),
      features: featuresField,
      stock: bike.stock === 'no' ? 'no' : 'yes',
      hl: bike.hl === '1' ? '1' : '',
      image: (bike.image || '').slice(0, 350000),
      gallery: (bike.gallery || []).slice(0, 6),
      order:
        typeof bike.order === 'number' && !Number.isNaN(bike.order)
          ? Math.min(1000000, Math.max(0, Math.round(bike.order)))
          : undefined,
      updatedAt: serverTimestamp(),
    }),
  };
}

export async function saveBike(bike: Omit<Bike, 'id'> & {id?: string}): Promise<Bike> {
  const id = bike.id || uid();
  const {cleanOldPrice, cleanFeatures, payload} = buildBikePayload(bike, false);
  try {
    await setDoc(doc(db, 'bikes', id), payload);
  } catch (error) {
    if (cleanOldPrice !== undefined && isPermissionDeniedError(error)) {
      const legacy = buildBikePayload(bike, true);
      try {
        await setDoc(doc(db, 'bikes', id), legacy.payload);
      } catch (retryError) {
        handleFirestoreError(
          retryError,
          bike.id ? OperationType.UPDATE : OperationType.CREATE,
          `bikes/${id}`,
        );
      }
    } else {
      handleFirestoreError(
        error,
        bike.id ? OperationType.UPDATE : OperationType.CREATE,
        `bikes/${id}`,
      );
    }
  }
  return {
    ...bike,
    id,
    features: cleanFeatures,
    oldPrice: cleanOldPrice,
    stock: payload.stock as 'yes' | 'no',
    order: payload.order as number | undefined,
  };
}

export function sortBikes(list: Bike[]): Bike[] {
  return [...list].sort((a, b) => {
    const oa = a.order ?? Number.MAX_SAFE_INTEGER;
    const ob = b.order ?? Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return a.id.localeCompare(b.id);
  });
}

export async function reorderBikes(orderedList: Bike[]): Promise<Bike[]> {
  const commitReorder = async (useLegacyOldPriceFallback: boolean) => {
    const batch = writeBatch(db);
    const updated: Bike[] = orderedList.map((b, idx) => {
      const nextOrder = idx + 1;
      if (b.order !== nextOrder) {
        const {payload} = buildBikePayload(
          {...b, order: nextOrder},
          useLegacyOldPriceFallback,
        );
        batch.set(doc(db, 'bikes', b.id), payload);
      }
      return {...b, order: nextOrder};
    });
    await batch.commit();
    return updated;
  };

  try {
    return await commitReorder(false);
  } catch (error) {
    const hasAnyOldPrice = orderedList.some(
      (b) => typeof b.oldPrice === 'number' && b.oldPrice > 0,
    );
    if (hasAnyOldPrice && isPermissionDeniedError(error)) {
      try {
        return await commitReorder(true);
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.UPDATE, 'bikes');
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, 'bikes');
  }
}

export async function savePart(part: Omit<Part, 'id'> & {id?: string}): Promise<Part> {
  const id = part.id || uid();
  const payload = cleanObj({
    name: part.name.trim(),
    code: part.code?.trim() || '',
    model: part.model.trim(),
    price: Number(part.price || 0),
    stock: part.stock === 'no' ? 'no' : 'yes',
    desc: part.desc || '',
    image: part.image || '',
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'parts', id), payload);
  } catch (error) {
    handleFirestoreError(error, part.id ? OperationType.UPDATE : OperationType.CREATE, `parts/${id}`);
  }
  return {...part, id, stock: payload.stock as 'yes' | 'no'};
}

export async function saveCamp(camp: Omit<Camp, 'id'> & {id?: string}): Promise<Camp> {
  const id = camp.id || uid();
  const payload = cleanObj({
    title: camp.title.trim(),
    date: camp.date,
    location: camp.location.trim(),
    note: camp.note || '',
    banner: camp.banner || '',
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'camps', id), payload);
  } catch (error) {
    handleFirestoreError(error, camp.id ? OperationType.UPDATE : OperationType.CREATE, `camps/${id}`);
  }
  return {...camp, id};
}

export async function saveBanner(
  banner: Omit<Banner, 'id' | 'createdAt'> & {id?: string; createdAt?: number},
): Promise<Banner> {
  const id = banner.id || uid();
  const isNew = !banner.id;
  const createdAt = banner.createdAt || Date.now();
  const baseFields = cleanObj({
    image: banner.image,
    title: (banner.title?.trim() || '').slice(0, 160),
    caption: (banner.caption?.trim() || '').slice(0, 300),
    bikeId: (banner.bikeId || '').slice(0, 128),
    active: banner.active !== false,
  });
  try {
    if (isNew) {
      await setDoc(doc(db, 'banners', id), {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'banners', id), baseFields);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `banners/${id}`);
  }
  return {...banner, id, createdAt, active: banner.active !== false};
}

export async function saveGalleryPhoto(
  photo: Omit<GalleryPhoto, 'id' | 'createdAt'> & {
    id?: string;
    createdAt?: number;
  },
): Promise<GalleryPhoto> {
  const id = photo.id || uid();
  const isNew = !photo.id;
  const createdAt = photo.createdAt || Date.now();
  const baseFields = cleanObj({
    image: photo.image,
    title: (photo.title?.trim() || '').slice(0, 160),
    caption: (photo.caption?.trim() || '').slice(0, 300),
  });

  if (photo.source === 'banner') {
    const bannerFields = cleanObj({
      ...baseFields,
      bikeId: '__gallery__',
      active: true,
    });
    try {
      await updateDoc(doc(db, 'banners', id), bannerFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `banners/${id}`);
    }
    return {...photo, id, createdAt, source: 'banner'};
  }

  try {
    if (isNew) {
      await setDoc(doc(db, 'gallery', id), {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'gallery', id), baseFields);
    }
    return {...photo, id, createdAt, source: 'gallery'};
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const bannerFields = cleanObj({
        ...baseFields,
        bikeId: '__gallery__',
        active: true,
      });
      try {
        if (isNew) {
          await setDoc(doc(db, 'banners', id), {
            ...bannerFields,
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'banners', id), bannerFields);
        }
        return {...photo, id, createdAt, source: 'banner'};
      } catch (retryError) {
        handleFirestoreError(
          retryError,
          isNew ? OperationType.CREATE : OperationType.UPDATE,
          `banners/${id}`,
        );
      }
    }
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `gallery/${id}`,
    );
  }
}

export async function deleteGalleryPhoto(photo: GalleryPhoto): Promise<void> {
  const col = photo.source === 'banner' ? 'banners' : 'gallery';
  try {
    await deleteDoc(doc(db, col, photo.id));
  } catch (error) {
    if (col === 'gallery' && isPermissionDeniedError(error)) {
      try {
        await deleteDoc(doc(db, 'banners', photo.id));
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.DELETE, `banners/${photo.id}`);
      }
    }
    handleFirestoreError(error, OperationType.DELETE, `${col}/${photo.id}`);
  }
}

export async function saveReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<Review> {
  const id = uid();
  const createdAt = Date.now();
  const payload = {
    name: review.name.trim().slice(0, 60),
    text: review.text.trim().slice(0, 600),
    rating: Math.min(5, Math.max(1, Math.round(review.rating || 5))),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
  return {...review, id, rating: payload.rating, createdAt};
}

export async function submitPendingReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<void> {
  const id = uid();
  const payload = {
    name: review.name.trim().slice(0, 60),
    text: review.text.trim().slice(0, 600),
    rating: Math.min(5, Math.max(1, Math.round(review.rating || 5))),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'revq', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `revq/${id}`);
  }
}

export async function approvePendingReview(pending: Review): Promise<Review> {
  const id = uid();
  const createdAt = Date.now();
  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', id), {
    name: pending.name.trim().slice(0, 60),
    text: pending.text.trim().slice(0, 600),
    rating: Math.min(5, Math.max(1, Math.round(pending.rating || 5))),
    createdAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'revq', pending.id));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${id}`);
  }
  return {
    id,
    name: pending.name,
    text: pending.text,
    rating: pending.rating,
    createdAt,
  };
}

export async function deleteItem(col: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, col, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${col}/${id}`);
  }
}

export async function generateUniqueBookingNo(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const candidate = 'BK-' + String(Math.floor(100000 + Math.random() * 900000));
    try {
      const snap = await getDoc(doc(db, 'booking_status', candidate));
      if (!snap.exists()) return candidate;
    } catch {
      return candidate;
    }
  }
  return 'BK-' + String(Math.floor(100000 + Math.random() * 900000));
}

export async function submitPublicBooking(input: {
  type: 'bike' | 'part' | 'service';
  name: string;
  phone: string;
  address?: string;
  note?: string;
  bikeId?: string;
  bikeName: string;
  price?: number;
  trx?: string;
  sender?: string;
  paid?: number;
  generateNo?: boolean;
}): Promise<string> {
  const trxNorm = input.trx ? normalizeTrx(input.trx) : '';
  if (input.trx && trxNorm.length < 3) {
    throw new Error('INVALID_TRX');
  }

  if (trxNorm) {
    try {
      const trxSnap = await getDoc(doc(db, 'used_trx', trxNorm));
      if (trxSnap.exists()) {
        throw new Error('DUPLICATE_TRX');
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_TRX') throw err;
      handleFirestoreError(err, OperationType.GET, `used_trx/${trxNorm}`);
    }
  }

  const no = input.generateNo === false ? '' : await generateUniqueBookingNo();
  const id = uid();
  const batch = writeBatch(db);

  const bookingPayload = cleanObj({
    no: no || undefined,
    type: input.type,
    name: input.name.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 30),
    address: input.address ? input.address.trim().slice(0, 400) : undefined,
    note: input.note ? input.note.trim().slice(0, 1000) : undefined,
    bikeId: input.bikeId || undefined,
    bikeName: input.bikeName.trim().slice(0, 200),
    price: typeof input.price === 'number' ? input.price : undefined,
    trx: trxNorm || undefined,
    sender: input.sender ? input.sender.trim().slice(0, 30) : undefined,
    paid: typeof input.paid === 'number' ? input.paid : undefined,
    status: 'pending',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'bookings', id), bookingPayload);

  if (no) {
    batch.set(doc(db, 'booking_status', no), {
      no,
      bikeName: input.bikeName.trim().slice(0, 200),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  }

  if (trxNorm) {
    batch.set(doc(db, 'used_trx', trxNorm), {
      trx: trxNorm,
      bookingNo: no || id,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bookings/${id}`);
  }

  return no;
}

export async function checkBookingStatus(rawInput: string): Promise<BookingStatusDoc | null> {
  const code = rawInput.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'booking_status', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      no: String(d.no || code),
      bikeName: String(d.bikeName || ''),
      status: (d.status === 'confirmed' || d.status === 'cancelled'
        ? d.status
        : 'pending') as BookingStatusDoc['status'],
      createdAt: toMillis(d.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `booking_status/${code}`);
  }
}

export async function updateBookingStatus(
  booking: Booking,
  status: Booking['status'],
): Promise<Booking> {
  const batch = writeBatch(db);
  const createdTs = Timestamp.fromMillis(booking.createdAt);
  const bookingPayload = cleanObj({
    no: booking.no,
    type: booking.type,
    name: booking.name,
    phone: booking.phone,
    address: booking.address,
    note: booking.note,
    bikeId: booking.bikeId,
    bikeName: booking.bikeName,
    price: booking.price,
    trx: booking.trx,
    sender: booking.sender,
    paid: booking.paid,
    status,
    chassis: booking.chassis,
    engine: booking.engine,
    color: booking.color,
    dnote: booking.dnote,
    challanAt: booking.challanAt ? Timestamp.fromMillis(booking.challanAt) : undefined,
    createdAt: createdTs,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'bookings', booking.id), bookingPayload);
  if (booking.no) {
    batch.set(doc(db, 'booking_status', booking.no), {
      no: booking.no,
      bikeName: booking.bikeName,
      status,
      createdAt: createdTs,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
  return {...booking, status};
}

export async function saveBookingChallan(
  booking: Booking,
  fields: {chassis?: string; engine?: string; color?: string; dnote?: string},
): Promise<Booking> {
  const challanMs = booking.challanAt || Date.now();
  const payload = cleanObj({
    no: booking.no,
    type: booking.type,
    name: booking.name,
    phone: booking.phone,
    address: booking.address,
    note: booking.note,
    bikeId: booking.bikeId,
    bikeName: booking.bikeName,
    price: booking.price,
    trx: booking.trx,
    sender: booking.sender,
    paid: booking.paid,
    status: booking.status,
    chassis: fields.chassis?.trim() || undefined,
    engine: fields.engine?.trim() || undefined,
    color: fields.color?.trim() || undefined,
    dnote: fields.dnote?.trim() || undefined,
    challanAt: booking.challanAt ? Timestamp.fromMillis(booking.challanAt) : serverTimestamp(),
    createdAt: Timestamp.fromMillis(booking.createdAt),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'bookings', booking.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
  return {
    ...booking,
    ...fields,
    challanAt: challanMs,
  };
}

export async function submitPublicInquiry(input: {
  name: string;
  phone: string;
  msg: string;
}): Promise<void> {
  const id = uid();
  const payload = {
    name: input.name.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 30),
    msg: input.msg.trim().slice(0, 2000),
    read: false,
    status: 'new',
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inquiries', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inquiries/${id}`);
  }
}

export async function updateInquiry(
  inquiry: Inquiry,
  updates: Partial<Inquiry>,
): Promise<Inquiry> {
  const merged = {...inquiry, ...updates};
  const payload = cleanObj({
    name: merged.name,
    phone: merged.phone,
    msg: merged.msg,
    read: merged.read,
    status: merged.status,
    date: merged.date,
    comment: merged.comment,
    history: merged.history,
    createdAt: Timestamp.fromMillis(inquiry.createdAt),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'inquiries', inquiry.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inquiries/${inquiry.id}`);
  }
  return merged;
}

export async function saveSettings(next: ShowroomSettings): Promise<ShowroomSettings> {
  const payload = cleanObj({
    ...next,
    crMax: next.crMax !== undefined ? Number(next.crMax) : undefined,
    crMonths: next.crMonths !== undefined ? Number(next.crMonths) : undefined,
    crRate: next.crRate !== undefined ? Number(next.crRate) : undefined,
    crFree: next.crFree !== undefined ? Number(next.crFree) : undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'settings', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/main');
  }
  return next;
}
