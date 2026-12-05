# Bajaja Motors — Firebase সেটআপ

Firebase প্রজেক্ট: `bjaja-motors`

## প্রজেক্টের ধরন
সাইটটি একটি **একক HTML ফাইল (index.html)**, সাধারণ JavaScript দিয়ে লেখা। React/Vite/Next.js বা কোনো build টুল নেই।
তাই npm install বা `.env` লাগে না — Firebase সরাসরি অফিসিয়াল CDN থেকে লোড হয়।

## ফাইল তালিকা
| ফাইল | কাজ |
|---|---|
| `index.html` | আপনার সাইট। ডিজাইন/লেখা/ফিচার অপরিবর্তিত। শুধু ৩টি লাইন যোগ হয়েছে (Firebase হুক) |
| `firebase-config.js` | আপনার আসল Firebase কনফিগ + সুইচ (`firestore`, `analytics`) |
| `firebase.js` | Firebase চালু করে; Auth/Firestore/Storage/Analytics এর reusable getter; সাইটের ডেটা লেয়ারের অ্যাডাপ্টার |
| `firebase.json`, `.firebaserc` | Firebase Hosting ডিপ্লয় কনফিগ (প্রজেক্ট: bjaja-motors) |
| `firestore.rules`, `storage.rules` | নিরাপত্তা নিয়মের **টেমপ্লেট** (এখনো ডিপ্লয় করা হয়নি) |
| `.gitignore` | `.env`, `node_modules`, `.firebase/` বাদ দেয় |

## এখন কী চালু আছে
- ✅ Firebase App শুরু হয় (আপনার আসল কনফিগ দিয়ে)
- ✅ Google Analytics (কনফিগে measurementId আছে বলে) — বন্ধ করতে `firebase-config.js`-এ `analytics: false`
- ⏸️ **Firestore: বন্ধ** (`firestore: false`)। সাইট আগের মতোই চলে।
- ⏸️ **Authentication ও Storage: এখনো ব্যবহার হচ্ছে না।** শুধু `getAuthService()` / `getStorageService()` দিয়ে ডাকার জন্য প্রস্তুত।

## Firestore চালু করার ধাপ
1. Firebase Console → Build → **Firestore Database → Create database**
2. `firebase-config.js`-এ `firestore: true` করুন
3. সাইট তখন বাইক, পার্টস, বুকিং, ইনকোয়ারি, ব্যানার ইত্যাদি Firestore-এ সংরক্ষণ করবে (collections: bikes, parts, camps, banners, reviews, revq, bookings, inquiries; সেটিংস: `settings/main`)

⚠️ **নিরাপত্তা:** Firestore চালু করলে Rules দিতে হবে। এখন অ্যাডমিন লগইন শুধু ব্রাউজারে পাসওয়ার্ড মেলানো (Firebase Auth নয়), তাই সত্যিকারের নিরাপদ Rules দিতে হলে আগে Auth লগইন যুক্ত করা দরকার (নিচে দেখুন)। "Test mode"-এ রাখলে ৩০ দিন পর বন্ধ হয়ে যায় এবং ততদিন ডেটা সবার জন্য খোলা থাকে।

## অ্যাডমিন লগইন (Firebase Auth) যুক্ত করার ধাপ
1. Console → Build → **Authentication → Get started → Email/Password** চালু করুন
2. Authentication → Users-এ অ্যাডমিন ইউজার যোগ করুন
3. কোডে: `const auth = await firebaseServices.getAuthService();` তারপর `signInWithEmailAndPassword` ব্যবহার করুন
4. অ্যাডমিন ইউজারকে custom claim `admin: true` দিন (Admin SDK/Cloud Functions থেকে), তারপর `firestore.rules` ডিপ্লয় করুন

## ডিপ্লয় (Firebase Hosting)
```
npm i -g firebase-tools
firebase login
firebase deploy --only hosting
```
(Firestore/Storage চালু না করে শুধু `--only hosting` ব্যবহার করুন)

## ডেভেলপমেন্ট নোট
- ES module ব্যবহারের কারণে `index.html` ফাইল ডাবল-ক্লিক করে (file://) খুললে Firebase লোড হবে না; লোকাল সার্ভার (`npx serve .`) বা Hosting-এ খুলুন। Firebase লোড না হলেও সাইট ঠিকই চলে।
- Firebase Console → Authentication → Settings → **Authorized domains**-এ আপনার ডোমেইন যোগ করুন।
- ব্রাউজার কনসোলে পরীক্ষা: `firebaseServices.app.options`
- ভবিষ্যতে Vite/React-এ গেলে `firebase-config.js`-এর মানগুলো `VITE_FIREBASE_*` এনভায়রনমেন্ট ভ্যারিয়েবলে সরানো যাবে।
