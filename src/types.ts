export interface Bike {
  id: string;
  name: string;
  model: string;
  brand?: string;
  price: number;
  oldPrice?: number;
  cc?: string;
  mileage?: string;
  color?: string;
  features?: string;
  stock: 'yes' | 'no';
  hl?: string;
  image?: string;
  gallery?: string[];
  order?: number;
}

export interface Part {
  id: string;
  name: string;
  code?: string;
  model: string;
  price: number;
  stock: 'yes' | 'no';
  desc?: string;
  image?: string;
}

export interface Camp {
  id: string;
  title: string;
  date: string;
  location: string;
  note?: string;
  banner?: string;
}

export interface Banner {
  id: string;
  image: string;
  title?: string;
  caption?: string;
  bikeId?: string;
  active: boolean;
  createdAt: number;
}

export interface GalleryPhoto {
  id: string;
  image: string;
  title?: string;
  caption?: string;
  createdAt: number;
  source?: 'gallery' | 'banner';
}

export interface Booking {
  id: string;
  no?: string;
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
  status: 'pending' | 'confirmed' | 'cancelled';
  chassis?: string;
  engine?: string;
  color?: string;
  dnote?: string;
  challanAt?: number;
  createdAt: number;
}

export interface BookingStatusDoc {
  no: string;
  bikeName: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: number;
}

export interface InquiryHistoryItem {
  date: string;
  comment: string;
  status: 'new' | 'processing' | 'complete' | 'close';
  at: number;
}

export interface Inquiry {
  id: string;
  name: string;
  phone: string;
  msg: string;
  read: boolean;
  status: 'new' | 'processing' | 'complete' | 'close';
  date?: string;
  comment?: string;
  history?: InquiryHistoryItem[];
  createdAt: number;
}

export interface Review {
  id: string;
  name: string;
  text: string;
  rating: number;
  createdAt: number;
}

export interface BrtaSection {
  t: string;
  items: string[];
}

export interface BrtaDoc {
  title: string;
  secs: BrtaSection[];
  note: string;
}

export interface ShowroomSettings {
  name?: string;
  tagline?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  hours?: string;
  badge?: string;
  bkash?: string;
  bkashType?: string;
  facebook?: string;
  youtube?: string;
  instagram?: string;
  tiktok?: string;
  serviceInfo?: string;
  warrantyInfo?: string;
  logo?: string;
  brta?: BrtaDoc;
  ticker?: string;
  tickerSpeed?: 's' | 'm' | 'f';
  emiOn?: '0' | '1';
  crMax?: number;
  crMonths?: number;
  crRate?: number;
  crFree?: number;
  emiNote?: string;
  trOn?: '0' | '1';
}

export type StoreTab = 'motorcycle' | 'parts' | 'service' | 'brta' | 'gallery';
export type AdminTab =
  | 'bikes'
  | 'bookings'
  | 'challans'
  | 'inquiries'
  | 'parts'
  | 'camps'
  | 'banners'
  | 'gallery'
  | 'reviews'
  | 'emi'
  | 'brta'
  | 'ticker'
  | 'settings';

export const PH =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#e4e7ec"/><g fill="none" stroke="#98a2b3" stroke-width="8"><circle cx="120" cy="190" r="45"/><circle cx="290" cy="190" r="45"/><path d="M120 190l55-70h60l55 70M175 120l-15-25h-25M235 120l-10 70"/></g></svg>',
  );

export const BD0 = 'LOVED IN 100 COUNTRIES';
export const TK0 =
  'স্বাগতম! নতুন মোটরসাইকেল, অরিজিনাল স্পেয়ার পার্টস ও সার্ভিসের জন্য আমাদের শোরুমে যোগাযোগ করুন।';
export const SI0 =
  '• প্রথম ফ্রি সার্ভিস: কেনার ১ মাস বা ৫০০–১,০০০ কিমি পর (যেটি আগে হয়)\n• এরপর প্রতি ২–৩ মাস বা ২,০০০–৩,০০০ কিমি পর পর সার্ভিস করান\n• ইঞ্জিন অয়েল, এয়ার ফিল্টার, চেইন ও ব্রেক নিয়মিত পরীক্ষা করান\n(মডেলভেদে নিয়ম ভিন্ন হতে পারে — সার্ভিস বুকলেট দেখুন বা শোরুমে জানুন)';
export const WI0 =
  '• নতুন বাইকে নির্দিষ্ট সময় বা কিমি পর্যন্ত কোম্পানি ওয়ারেন্টি থাকে (ব্র্যান্ড ও মডেলভেদে ভিন্ন)\n• ওয়ারেন্টি বজায় রাখতে নিয়মিত অনুমোদিত সার্ভিস করান ও সার্ভিস বুকলেট সংরক্ষণ করুন\n• দুর্ঘটনা বা অননুমোদিত পরিবর্তনজনিত ক্ষতি ওয়ারেন্টির বাইরে থাকে\n(বিস্তারিত জানতে শোরুমে যোগাযোগ করুন)';

export const BR0: BrtaDoc = {
  title: 'BRTA ডকুমেন্ট ও তথ্য',
  secs: [
    {
      t: '🏍️ মোটরসাইকেল রেজিস্ট্রেশন প্রসেস',
      items: [
        'বাইক কেনার সময় শোরুম থেকে মানি রিসিপ্ট, ডেলিভারি চালান এবং ইঞ্জিন ও চেসিস নম্বরের কাগজ সংগ্রহ করুন।',
        'BRTA-এর ফর্ম বা অনলাইন আবেদন পূরণ করে প্রয়োজনীয় কাগজপত্র (জাতীয় পরিচয়পত্র/পাসপোর্ট, শোরুমের কাগজ, ছবি ইত্যাদি) জমা দিন।',
        'নির্ধারিত রেজিস্ট্রেশন ফি ও ট্যাক্স ব্যাংক বা অনলাইনে জমা দিন।',
        'BRTA অফিসে বাইক পরিদর্শন ও বায়োমেট্রিক (আঙুলের ছাপ ও ছবি) সম্পন্ন করুন।',
        'অনুমোদনের পর রেজিস্ট্রেশন নম্বর ও ট্যাক্স টোকেন পাবেন। পরে SMS-এর মাধ্যমে ডিজিটাল রেজিস্ট্রেশন সার্টিফিকেট (স্মার্ট কার্ড) ও নম্বর প্লেট সংগ্রহের তথ্য আসবে।',
      ],
    },
    {
      t: '🪪 ড্রাইভিং লাইসেন্স প্রসেস',
      items: [
        'মোটরসাইকেল চালাতে ন্যূনতম বয়স ১৮ বছর হতে হয়।',
        'BRTA-এর অনলাইন পোর্টালে আবেদন করে ছবি, জাতীয় পরিচয়পত্র ও প্রয়োজনীয় কাগজ দিন এবং ফি জমা দিন।',
        'মেডিক্যাল পরীক্ষা, লিখিত ও ব্যবহারিক (ড্রাইভিং) পরীক্ষায় অংশ নিন।',
        'পাস করলে স্মার্ট কার্ড লাইসেন্স সংগ্রহ করুন। নতুন লাইসেন্সধারীরা প্রথমে সাধারণত লার্নার/শিক্ষানবিশ ধাপ পার হন।',
      ],
    },
    {
      t: '🔎 নম্বর প্লেট ও স্মার্ট কার্ড অনলাইনে চেক',
      items: [
        'BRTA-এর অফিসিয়াল ওয়েবসাইট https://www.brta.gov.bd এর অনলাইন সেবা অংশে যান।',
        'রেজিস্ট্রেশন বা চেসিস নম্বর দিয়ে গাড়ির তথ্য, ট্যাক্স টোকেন ও মেয়াদ যাচাই করা যায়।',
        'স্মার্ট কার্ড ও নম্বর প্লেট প্রস্তুত হলে নিবন্ধিত মোবাইলে SMS যায়; অনলাইনেও অবস্থা দেখা যায়। তাই মোবাইল নম্বর সঠিক রাখুন।',
      ],
    },
    {
      t: '📅 রেজিস্ট্রেশনের মেয়াদ',
      items: [
        'রেজিস্ট্রেশন ক্যাটাগরি অনুযায়ী মোটরসাইকেল সাধারণত ২ বছর বা ১০ বছরের জন্য করা যায়।',
        'মেয়াদ শেষের আগে BRTA থেকে নবায়ন করুন; ট্যাক্স টোকেনও নিয়মিত নবায়ন করতে হয়।',
        'মেয়াদোত্তীর্ণ কাগজে বাইক চালালে জরিমানা হতে পারে।',
      ],
    },
  ],
  note: 'ℹ️ নিয়ম, ফি ও প্রক্রিয়া সময়ে সময়ে এবং অঞ্চলভেদে বদলাতে পারে। সর্বশেষ তথ্যের জন্য BRTA-এর অফিসিয়াল ওয়েবসাইট বা নিকটস্থ BRTA অফিসে নিশ্চিত হয়ে নিন।',
};

export const SEC: Record<StoreTab, [string, string]> = {
  motorcycle: ['🏍️', 'MOTORCYCLE'],
  parts: ['⚙️', 'SPARE PARTS'],
  service: ['🔧', 'SERVICE'],
  brta: ['📄', 'BRTA DOCUMENT'],
  gallery: ['🖼️', 'PHOTO GALLERY'],
};

export const ST: Record<Booking['status'], string> = {
  pending: 'অপেক্ষমাণ',
  confirmed: 'নিশ্চিত',
  cancelled: 'বাতিল',
};

export const IS: Record<Inquiry['status'], string> = {
  new: 'নতুন',
  processing: 'প্রসেসিং',
  complete: 'সম্পন্ন',
  close: 'বন্ধ',
};
