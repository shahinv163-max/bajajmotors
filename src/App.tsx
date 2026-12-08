/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged, signOut, type User} from 'firebase/auth';
import {auth} from './firebase';
import firestoreRulesText from '../firestore.rules?raw';
import {
  checkIsAdmin,
  loadAdminData,
  loadPublicData,
} from './services/showroomDb';
import {
  SEC,
  type Banner,
  type Bike,
  type Booking,
  type Camp,
  type GalleryPhoto,
  type Inquiry,
  type Part,
  type Review,
  type ShowroomSettings,
  type StoreTab,
} from './types';
import {ErrorBoundary} from './components/ErrorBoundary';
import {Header, Footer} from './components/ShowroomChrome';
import {Storefront} from './components/Storefront';
import {AdminPanel} from './components/AdminPanel';

function parseHashRoute(): {isAdminRoute: boolean; storeTab: StoreTab} {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'admin') {
    return {isAdminRoute: true, storeTab: 'motorcycle'};
  }
  if (hash in SEC) {
    return {isAdminRoute: false, storeTab: hash as StoreTab};
  }
  return {isAdminRoute: false, storeTab: 'motorcycle'};
}

function ShowroomApp() {
  const initialRoute = parseHashRoute();
  const [isAdminRoute, setIsAdminRoute] = useState(initialRoute.isAdminRoute);
  const [storeTab, setStoreTab] = useState<StoreTab>(initialRoute.storeTab);

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);

  // Firestore collections state
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [rulesPending, setRulesPending] = useState(false);
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [camps, setCamps] = useState<Camp[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<ShowroomSettings>({});

  // Admin-only collections
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [revq, setRevq] = useState<Review[]>([]);

  // Header highlight bike selection
  const [selectedBikeFromHeader, setSelectedBikeFromHeader] =
    useState<Bike | null>(null);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Listen to hash changes
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setIsAdminRoute(parsed.isAdminRoute);
      if (!parsed.isAdminRoute) {
        setStoreTab(parsed.storeTab);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Update page title
  useEffect(() => {
    document.title = settings.name || 'মোটরসাইকেল শোরুম';
  }, [settings.name]);

  // Load public Firestore data
  const fetchPublic = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const data = await loadPublicData();
      setBikes(data.bikes);
      setParts(data.parts);
      setCamps(data.camps);
      setBanners(data.banners);
      setGalleryPhotos(data.galleryPhotos);
      setReviews(data.reviews);
      setSettings(data.settings);
      setRulesPending(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Missing or insufficient permissions')) {
        setRulesPending(true);
      } else {
        showToast('Firestore থেকে ডাটা লোড করা যায়নি — নেটওয়ার্ক চেক করুন');
      }
    } finally {
      setLoadingPublic(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchPublic();
  }, [fetchPublic]);

  const verifyAdminUser = useCallback(async (u: User | null) => {
    if (!u) {
      setIsAdmin(false);
      setBookings([]);
      setInquiries([]);
      setRevq([]);
      return;
    }
    setAdminChecking(true);
    try {
      const ok = await checkIsAdmin(u.uid, u.email, u.emailVerified);
      setIsAdmin(ok);
      if (ok) {
        const adminData = await loadAdminData();
        setBookings(adminData.bookings);
        setInquiries(adminData.inquiries);
        setRevq(adminData.revq);
      }
    } catch {
      showToast('অ্যাডমিন ডাটা লোড করতে পারমিশন সমস্যা হয়েছে — Firestore Rules চেক করুন');
    } finally {
      setAdminChecking(false);
    }
  }, [showToast]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      void verifyAdminUser(currentUser);
    });
    return unsub;
  }, [verifyAdminUser]);

  const navigateStoreTab = (tab: StoreTab) => {
    window.location.hash = `#${tab}`;
    setIsAdminRoute(false);
    setStoreTab(tab);
  };

  const navigateAdmin = () => {
    window.location.hash = '#admin';
    setIsAdminRoute(true);
  };

  const goSection = (sectionId: string) => {
    if (isAdminRoute || storeTab !== 'motorcycle') {
      navigateStoreTab('motorcycle');
    }
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({behavior: 'smooth'});
    }, 60);
  };

  const handleLogout = async () => {
    await signOut(auth);
    showToast('লগআউট হয়েছে');
  };

  return (
    <div className="sr-shell">
      <Header
        settings={settings}
        bikes={bikes}
        isAdminRoute={isAdminRoute}
        isSignedInAdmin={Boolean(user)}
        onGoHome={() => navigateStoreTab('motorcycle')}
        onGoSection={goSection}
        onGoAdmin={navigateAdmin}
        onLogout={handleLogout}
        onOpenBike={(bike) => {
          if (isAdminRoute || storeTab !== 'motorcycle') {
            navigateStoreTab('motorcycle');
          }
          setSelectedBikeFromHeader(bike);
        }}
      />

      {rulesPending ? (
        <div className="w no-print" style={{marginTop: 14}}>
          <div className="pn" style={{borderColor: 'var(--ac)', marginBottom: 0}}>
            <b>⚠️ Firestore Rules এখনো পাবলিশ করা হয়নি</b>
            <p className="br" style={{margin: '6px 0 10px'}}>
              Firebase Console (<code>bjaja-motors</code>) → Firestore Database →{' '}
              <b>Rules</b> ট্যাবে গিয়ে সাইটের Firestore Rules পেস্ট করে{' '}
              <b>Publish</b> করুন।
            </p>
            <div className="row" style={{flexWrap: 'wrap', paddingTop: 0}}>
              <button
                type="button"
                className="btn s"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(firestoreRulesText)
                    .then(() => showToast('Firestore Rules কপি হয়েছে'), () => {});
                }}
              >
                📋 Firestore Rules কপি করুন
              </button>
              <button
                type="button"
                className="btn o s"
                onClick={() => void fetchPublic()}
              >
                🔄 আবার চেষ্টা করুন
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {loadingPublic && !isAdminRoute ? (
        <div className="w" style={{padding: '40px 16px', textAlign: 'center'}}>
          <span className="br">লোড হচ্ছে...</span>
        </div>
      ) : isAdminRoute ? (
        <AdminPanel
          user={user}
          authLoading={authLoading}
          isAdmin={isAdmin}
          adminChecking={adminChecking}
          onRetryAdminCheck={() => void verifyAdminUser(user)}
          onLogout={handleLogout}
          bikes={bikes}
          bookings={bookings}
          inquiries={inquiries}
          parts={parts}
          camps={camps}
          banners={banners}
          galleryPhotos={galleryPhotos}
          reviews={reviews}
          revq={revq}
          settings={settings}
          onUpdateState={{
            setBikes,
            setBookings,
            setInquiries,
            setParts,
            setCamps,
            setBanners,
            setGalleryPhotos,
            setReviews,
            setRevq,
            setSettings,
          }}
          onToast={showToast}
        />
      ) : (
        <>
          <Storefront
            activeTab={storeTab}
            onSelectTab={navigateStoreTab}
            bikes={bikes}
            parts={parts}
            camps={camps}
            banners={banners}
            galleryPhotos={galleryPhotos}
            reviews={reviews}
            settings={settings}
            selectedBikeFromHeader={selectedBikeFromHeader}
            onClearHeaderBike={() => setSelectedBikeFromHeader(null)}
            onToast={showToast}
          />
          <Footer
            settings={settings}
            showStatusLookup={storeTab !== 'brta'}
            onToast={showToast}
          />
        </>
      )}

      {toastMsg ? <div className="tt no-print">{toastMsg}</div> : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShowroomApp />
    </ErrorBoundary>
  );
}
