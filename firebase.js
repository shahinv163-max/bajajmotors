// Firebase Setup (Modular SDK v10, অফিসিয়াল gstatic CDN থেকে)
// - শুধু Firebase App শুরুতে চালু হয়।
// - Auth / Firestore / Storage / Analytics ব্যবহারের সময় (lazy) লোড হয়, তাই যেটা ব্যবহার হচ্ছে না সেটা লোডও হয় না।
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { firebaseConfig, firebaseFlags } from "./firebase-config.js";

const CDN = "https://www.gstatic.com/firebasejs/10.12.2/";

export const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

// ---- Services (আলাদা আলাদা, দরকার হলে await করে নিন) ----
export async function getAuthService() {
  const { getAuth } = await import(CDN + "firebase-auth.js");
  return getAuth(app);
}
export async function getFirestoreService() {
  const { getFirestore } = await import(CDN + "firebase-firestore.js");
  return getFirestore(app);
}
export async function getStorageService() {
  const { getStorage } = await import(CDN + "firebase-storage.js");
  return getStorage(app);
}
export async function getAnalyticsService() {
  const m = await import(CDN + "firebase-analytics.js");
  return (await m.isSupported()) ? m.getAnalytics(app) : null;
}

// ---- Firestore → সাইটের বিদ্যমান ডেটা লেয়ারের সাথে মেলানো অ্যাডাপ্টার ----
// সাইট শুধু এই ৫টি কল ব্যবহার করে:
//   db.collection(c).get()  ·  db.collection(c).doc(id).set(d)  ·  db.collection(c).doc(id).delete()
//   db.doc("settings/main").get()  ·  db.doc("settings/main").set(d)
export async function createDbAdapter() {
  const { getFirestore, collection, doc, getDocs, getDoc, setDoc, deleteDoc } =
    await import(CDN + "firebase-firestore.js");
  const fs = getFirestore(app);
  return {
    collection: (c) => ({
      get: async () => {
        const s = await getDocs(collection(fs, c));
        return { docs: s.docs.map((d) => ({ id: d.id, data: () => d.data() })) };
      },
      doc: (id) => ({
        set: (d) => setDoc(doc(fs, c, id), d),
        delete: () => deleteDoc(doc(fs, c, id)),
      }),
    }),
    doc: (path) => ({
      get: async () => {
        const s = await getDoc(doc(fs, path));
        return { data: () => (s.exists() ? s.data() : undefined) };
      },
      set: (d) => setDoc(doc(fs, path), d),
    }),
  };
}

export { firebaseConfig, firebaseFlags };

// ---- সাইটের সাথে সংযোগ ----
const services = {
  app, firebaseConfig, flags: firebaseFlags,
  useFirestore: !!firebaseFlags.firestore,
  getAuthService, getFirestoreService, getStorageService, getAnalyticsService, createDbAdapter,
};
window.firebaseServices = services; // ব্রাউজার কনসোলে পরীক্ষার জন্য: firebaseServices.app.options
if (firebaseFlags.analytics) getAnalyticsService().catch(() => {});
if (window.__fbDone) window.__fbDone(services);
