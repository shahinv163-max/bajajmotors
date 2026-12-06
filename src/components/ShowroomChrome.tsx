import {useState, type FormEvent} from 'react';
import {
  BD0,
  TK0,
  type Bike,
  type Booking,
  type BookingStatusDoc,
  type ShowroomSettings,
} from '../types';
import {bn, checkBookingStatus} from '../services/showroomDb';

interface HeaderProps {
  settings: ShowroomSettings;
  bikes: Bike[];
  isAdminRoute: boolean;
  isSignedInAdmin: boolean;
  onGoHome: () => void;
  onGoSection: (id: string) => void;
  onGoAdmin: () => void;
  onLogout: () => void;
  onOpenBike: (bike: Bike) => void;
}

export function Header({
  settings,
  bikes,
  isAdminRoute,
  isSignedInAdmin,
  onGoHome,
  onGoSection,
  onGoAdmin,
  onLogout,
  onOpenBike,
}: HeaderProps) {
  const badgeText = (settings.badge == null ? BD0 : settings.badge).trim();
  const highlights = !isAdminRoute ? bikes.filter((b) => b.hl === '1') : [];

  return (
    <header className="no-print">
      <div className="w nav">
        <a
          className="logo"
          href="#motorcycle"
          onClick={(e) => {
            e.preventDefault();
            onGoHome();
          }}
        >
          {settings.logo ? <img src={settings.logo} alt="" /> : '🏍️'}
          <span>{settings.name || 'মোটরসাইকেল শোরুম'}</span>
        </a>
        {badgeText ? <span className="hb">🌍 {badgeText}</span> : null}
        <span className="sp" />
        <button type="button" className="l" onClick={() => onGoSection('bikes')}>
          বাইকসমূহ
        </button>
        <button type="button" className="l" onClick={() => onGoSection('contact')}>
          যোগাযোগ
        </button>
        {isAdminRoute ? (
          <>
            <button type="button" className="btn o s" onClick={onGoHome}>
              ওয়েবসাইট
            </button>
            {isSignedInAdmin ? (
              <button
                type="button"
                className="btn s"
                style={{marginLeft: 6}}
                onClick={onLogout}
              >
                লগআউট
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className="btn o s"
            style={{marginLeft: 10}}
            onClick={onGoAdmin}
          >
            অ্যাডমিন
          </button>
        )}
      </div>
      {highlights.length > 0 ? (
        <div className="w hlr">
          <span className="hlt">🔥 নতুন এসেছে:</span>
          {highlights.map((b) => (
            <button
              key={b.id}
              type="button"
              className="hlc"
              onClick={() => onOpenBike(b)}
            >
              {b.name || b.model}
            </button>
          ))}
        </div>
      ) : null}
    </header>
  );
}

export function MarqueeBar({
  text,
  speed,
  preview,
}: {
  text?: string;
  speed?: 's' | 'm' | 'f';
  preview?: boolean;
}) {
  const clean = String(text || '')
    .trim()
    .replace(/\s*\n+\s*/g, '  •  ');
  if (!clean) return null;
  const k = ({s: 0.5, m: 0.35, f: 0.22} as const)[speed || 'm'] || 0.35;
  const dur = Math.max(12, Math.round(clean.length * k));

  return (
    <div className={`mq ${preview ? 'pv' : ''} no-print`}>
      <div className="mqi" style={{animationDuration: `${dur}s`}}>
        {clean}
      </div>
    </div>
  );
}

interface FooterProps {
  settings: ShowroomSettings;
  showStatusLookup: boolean;
  onToast: (msg: string) => void;
}

export function Footer({settings, showStatusLookup, onToast}: FooterProps) {
  const [lookupInput, setLookupInput] = useState('');
  const [lookupResult, setLookupResult] = useState<
    BookingStatusDoc | 'not_found' | null
  >(null);
  const [checking, setChecking] = useState(false);

  const waDigits = String(settings.whatsapp || '').replace(/\D/g, '');
  const socialLinks = (
    [
      ['facebook', 'Facebook'],
      ['youtube', 'YouTube'],
      ['instagram', 'Instagram'],
      ['tiktok', 'TikTok'],
    ] as const
  ).filter(([key]) => /^https:\/\//.test(settings[key] || ''));

  const tickerText = (
    settings.ticker == null ? TK0 : String(settings.ticker)
  ).trim();

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setChecking(true);
    try {
      const res = await checkBookingStatus(lookupInput);
      setLookupResult(res || 'not_found');
    } catch {
      onToast('স্ট্যাটাস যাচাই করতে সমস্যা হয়েছে');
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <footer className="no-print">
        <div className="w">
          {showStatusLookup ? (
            <div
              style={{
                background: '#1b2027',
                borderRadius: 10,
                padding: 12,
                marginBottom: 16,
                maxWidth: 460,
              }}
            >
              <b style={{color: '#fff'}}>📋 বুকিং স্ট্যাটাস দেখুন</b>
              <form
                onSubmit={handleCheck}
                style={{marginTop: 8, display: 'flex', gap: 8}}
              >
                <input
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="বুকিং নাম্বার (যেমন BK-123456)"
                  required
                  style={{flex: 1}}
                />
                <button className="btn s" disabled={checking}>
                  {checking ? '...' : 'দেখুন'}
                </button>
              </form>
              {lookupResult ? (
                <div style={{marginTop: 8}}>
                  {lookupResult === 'not_found' ? (
                    <span className="br">কিছু পাওয়া যায়নি।</span>
                  ) : (
                    <>
                      <b>{lookupResult.no}</b> · {lookupResult.bikeName} —{' '}
                      {lookupResult.status === 'confirmed' ? (
                        <span className="tag ok">✅ নিশ্চিত — অর্ডার সম্পন্ন</span>
                      ) : lookupResult.status === 'cancelled' ? (
                        <span className="tag no">বাতিল</span>
                      ) : (
                        <span className="tag">⏳ অ্যাডমিনের কনফার্মেশনের অপেক্ষায়</span>
                      )}
                    </>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          <b style={{color: '#fff'}}>
            {settings.name || 'মোটরসাইকেল শোরুম'}
          </b>
          <br />
          {settings.address ? (
            <>
              📍 {settings.address}
              <br />
            </>
          ) : null}
          {settings.phone ? (
            <>
              📞 {settings.phone}
              <br />
            </>
          ) : null}
          <div style={{marginTop: 8}}>
            {socialLinks.map(([key, label]) => (
              <a
                key={key}
                href={settings[key]}
                target="_blank"
                rel="noopener noreferrer"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {tickerText ? (
        <>
          <div className="no-print" style={{height: 44}} />
          <MarqueeBar text={tickerText} speed={settings.tickerSpeed} />
        </>
      ) : null}

      {waDigits ? (
        <a
          className="wa no-print"
          href={`https://wa.me/${waDigits}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          💬 WhatsApp
        </a>
      ) : null}
    </>
  );
}

export function ChallanContent({
  booking,
  settings,
}: {
  booking: Booking;
  settings: ShowroomSettings;
}) {
  const isBike = !booking.type || booking.type === 'bike';
  const due = (booking.price || 0) - (booking.paid || 0);
  const dt = new Date(booking.challanAt || Date.now()).toLocaleDateString('bn-BD');
  const dn = (booking.no || booking.id || '').replace('BK-', '').slice(-6);

  const renderRow = (label: string, value?: string) =>
    value ? (
      <tr>
        <th style={{width: '34%'}}>{label}</th>
        <td>{value}</td>
      </tr>
    ) : null;

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          borderBottom: '2px solid #000',
          paddingBottom: 10,
        }}
      >
        {settings.logo ? (
          <img
            src={settings.logo}
            alt=""
            style={{height: 60, width: 'auto', borderRadius: 0}}
          />
        ) : null}
        <div style={{flex: 1}}>
          <div style={{fontSize: 24, fontWeight: 700}}>
            {settings.name || 'মোটরসাইকেল শোরুম'}
          </div>
          <div>
            {settings.address || ''}
            {settings.phone ? ` · ফোন: ${settings.phone}` : ''}
          </div>
        </div>
        <div style={{textAlign: 'right'}}>
          <div style={{fontSize: 20, fontWeight: 700}}>ডেলিভারি চালান</div>
          <div>নং: DC-{dn}</div>
          <div>তারিখ: {dt}</div>
        </div>
      </div>

      <table style={{margin: '16px 0'}}>
        <tbody>
          {renderRow('বুকিং নাম্বার', booking.no)}
          {renderRow('গ্রাহকের নাম', booking.name)}
          {renderRow('মোবাইল', booking.phone)}
          {renderRow('ঠিকানা', booking.address)}
          {renderRow(isBike ? 'মোটরসাইকেল' : 'পণ্য', booking.bikeName)}
          {isBike ? (
            <>
              {renderRow('চেসিস নাম্বার', booking.chassis)}
              {renderRow('ইঞ্জিন নাম্বার', booking.engine)}
              {renderRow('রং', booking.color)}
            </>
          ) : null}
          {booking.price ? renderRow('মোট মূল্য', `৳ ${bn(booking.price)}`) : null}
          {renderRow('বিকাশ TrxID', booking.trx)}
          {booking.paid ? renderRow('পরিশোধিত', `৳ ${bn(booking.paid)}`) : null}
          {booking.price && booking.paid
            ? renderRow('বাকি', due > 0 ? `৳ ${bn(due)}` : 'কিছু নেই')
            : null}
          {renderRow('নোট', booking.dnote)}
        </tbody>
      </table>

      <p>উপরোক্ত পণ্যটি ভালো অবস্থায় বুঝে পেয়েছি।</p>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 70,
        }}
      >
        <div
          style={{
            borderTop: '1px solid #000',
            paddingTop: 4,
            minWidth: 170,
            textAlign: 'center',
          }}
        >
          গ্রাহকের স্বাক্ষর
        </div>
        <div
          style={{
            borderTop: '1px solid #000',
            paddingTop: 4,
            minWidth: 170,
            textAlign: 'center',
          }}
        >
          কর্তৃপক্ষের স্বাক্ষর
        </div>
      </div>
    </>
  );
}
