// Firebase কনফিগারেশন — Firebase Console থেকে পাওয়া আসল মান।
// দ্রষ্টব্য: Firebase Web কনফিগ গোপন কোনো পাসওয়ার্ড নয় (এটা ব্রাউজারে দেখা যায়, এটাই নিয়ম)।
// ডেটার নিরাপত্তা আসে Firestore/Storage Rules এবং Authentication থেকে — ফাইল লুকানো থেকে নয়।
export const firebaseConfig = {
  apiKey: "AIzaSyBQK4Z2jR_xfjYOg13icrwKLFv-sIHKNco",
  authDomain: "bjaja-motors.firebaseapp.com",
  projectId: "bjaja-motors",
  storageBucket: "bjaja-motors.firebasestorage.app",
  messagingSenderId: "281580969401",
  appId: "1:281580969401:web:089358633964c8ebebaa68",
  measurementId: "G-P23MG5K63X"
};

// কোন সার্ভিস চালু থাকবে তার সুইচ।
// firestore: false থাকলে সাইট আগের মতোই চলে (ডেটা শুধু ওই ব্রাউজারে সংরক্ষিত হয়)।
// Firebase Console-এ Firestore Database "Create database" করার পর এটা true করুন।
// analytics: Google Analytics ভিজিটর পরিসংখ্যান। দরকার না হলে false করুন।
export const firebaseFlags = {
  firestore: false,
  analytics: true
};
