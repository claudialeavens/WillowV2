import React, { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Download,
  Archive as ArchiveIcon,
  ArrowRight,
  Bell,
  Brain,
  Footprints,
  Timer,
  CalendarCheck,
  Check,
  ChevronRight,
  ChevronDown,
  MessageCircle,
  Cloud,
  Compass,
  Heart,
  Lightbulb,
  ListChecks,
  Sparkles,
  Sprout,
  Home,
  Menu,
  Mic,
  MicOff,
  Info,
  ShieldCheck,
  Leaf,
  LogOut,
  Pause,
  Pin,
  Play,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from './useAuth';
import { DeviceSync } from './DeviceSync';
import { useTrackingRecord } from './useTrackingRecord';
import { FavouriteQuotesProvider, FavouriteQuotesWindow, QuoteHeart } from './FavouriteQuotes';
import { useDailyLandingQuote } from './useDailyLandingQuote';
import { setMicrophoneEnabled, setSpeakerEnabled, useAudioModes } from './useAudioModes';
import { deleteHabitGoal, habitGoals, saveHabitGoal, toggleGoalDay, setHabitGoalOrder } from './habitGoals';
import { SPEAKER_VOICES, useVoicePreference } from './useVoicePreference';
import { getVoicePlaybackRate } from './textToSpeech';
import { setVoicePreviewActive } from './voicePreviewState';
import { BreakSupport } from './BreakSupport';
import { getLatestConversation, getLocalLatestConversation, recordActivity } from './conversationStore';
import { Archive } from './Archive';
import { MenuNotes } from './MenuNotes';
import { MyPetals } from './MyPetals';
import { SortablePetalList } from './SortablePetalList';
import { FavouritePractices } from './FavouritePractices';
import { AccountPetalInspiration } from './AccountPetalInspiration';
import { PetalPinProvider, usePetalPin } from './PetalPin';
import './styles.css';

const DownloadContent = lazy(() => import('./DownloadContent').then(module => ({ default: module.DownloadContent })));

const AuthModal = lazy(() =>
  import('./AuthModal').then((module) => ({ default: module.AuthModal })),
);
const PinnedActionDiscovery = lazy(() => import('./PinnedActionDiscovery.jsx').then(module => ({ default: module.PinnedActionDiscovery })));
const MeaningDiscovery = lazy(() => import('./MeaningDiscovery.jsx').then((module) => ({ default: module.MeaningDiscovery })));

const AccountDailyCheckIn = ({ userId, onOpenWeek }) => {
  const { value: habit, update: setHabit, loading, status } = useTrackingRecord('habit', userId, null, `willow-daily-habit:${userId}`);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const nextDay = new Date(today);
    nextDay.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setToday(new Date()), Math.max(1, nextDay.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [today]);
  const dateKey = habitDateKey(today);

  return <details className="account-card account-check-in" open>
    <summary className="account-card-heading"><span className="account-card-icon"><CalendarCheck aria-hidden="true" /></span><strong>Today’s check-in</strong><span className="account-card-date">{today.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><ChevronDown className="account-card-chevron" aria-hidden="true" /></summary>
    <div className="account-card-body">
    {loading ? <p role="status">Loading your goals…</p> : habit && habitGoals(habit, dateKey).length > 0 ? (
      <>
        <div className="account-check-in-goals">
          {habitGoals(habit, dateKey).map((goal) => <label key={goal.id} title={goal.title}>
            <input type="checkbox" checked={goal.days.includes(dateKey)} aria-label={`${goal.title}: completed today`} onChange={() => setHabit((current) => toggleGoalDay(current, goal.id, dateKey))} />
            <span>{goal.title}</span>
          </label>)}
        </div>
        <p className="account-check-in-status" role="status">{status}</p>
      </>
    ) : <p>Add goals in Keep me on track to check in here.</p>}
    <button type="button" className="account-week-view" onClick={onOpenWeek}><CalendarCheck aria-hidden="true" /><span>View or edit week</span><ChevronRight aria-hidden="true" /></button>
    </div>
  </details>;
};

const AccountReminders = ({ userId }) => {
  const { value: reminders, update: setReminders, loading, status } = useTrackingRecord('reminders', userId, [], `willow-custom-reminders:${userId}`);
  const [draft, setDraft] = useState(null);
  return <details className="account-card account-reminders" open>
    <summary className="account-card-heading"><span className="account-card-icon"><Bell aria-hidden="true" /></span><strong>My reminders</strong><ChevronDown className="account-card-chevron" aria-hidden="true" /></summary>
    <div className="account-card-body">
    {loading ? <p role="status">Loading your reminders…</p> : <>
      {!reminders.length && !draft && <p>Add a reminder, then click its name whenever you need it.</p>}
      <div className="account-reminder-list">
        {reminders.map((reminder) => <details key={reminder.id} className="account-reminder">
          <summary><Bell aria-hidden="true" /><span>{reminder.title}</span><ChevronRight className="account-reminder-chevron" aria-hidden="true" /></summary>
          <p className="account-reminder-message">{reminder.message}</p>
          <div className="account-reminder-actions">
            <button type="button" onClick={() => setDraft({ ...reminder })} aria-label={`Edit reminder: ${reminder.title}`}>Edit</button>
            <button type="button" onClick={() => { setReminders((current) => current.filter((item) => item.id !== reminder.id)); if (draft?.id === reminder.id) setDraft(null); }} aria-label={`Remove reminder: ${reminder.title}`}>Remove</button>
          </div>
        </details>)}
      </div>
      {draft ? <form className="account-reminder-editor" onSubmit={(event) => {
        event.preventDefault();
        const title = draft.title.trim();
        const message = draft.message.trim();
        if (!title || !message) return;
        const next = { ...draft, title, message };
        setReminders((current) => current.some((item) => item.id === next.id) ? current.map((item) => item.id === next.id ? next : item) : [...current, next]);
        setDraft(null);
      }}>
        <label>Short name<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={60} placeholder="e.g., Take a breath" required autoFocus /></label>
        <label>Remind me…<textarea value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} maxLength={1000} placeholder="Write what you’d like to be reminded of." required /></label>
        <div className="account-reminder-actions"><button type="submit" disabled={!draft.title.trim() || !draft.message.trim()}>Save reminder</button><button type="button" onClick={() => setDraft(null)}>Cancel</button></div>
      </form> : <button className="account-reminder-add" type="button" onClick={() => setDraft({ id: crypto.randomUUID(), title: '', message: '' })}>+ Add reminder</button>}
    </>}
    {!loading && <p className="account-check-in-status" role="status">{status}</p>}
    </div>
  </details>;
};

const AccountButton = ({ auth, onSignIn }) => {
  const { openWeek } = React.useContext(NavigationContext);
  const menuRef = useRef(null);
  const [checkInOpen, setCheckInOpen] = useState(false);

  useEffect(() => {
    const closeOutside = (event) => {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && menuRef.current?.open) {
        menuRef.current.open = false;
        menuRef.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);
  if (auth.loading) {
    return <span className="account-loading" aria-label="Loading account" />;
  }

  if (!auth.user || auth.isGuest) {
    return (
      <button className="sign-in" type="button" onClick={onSignIn} aria-label="Sign in">
        <User aria-hidden="true" />
      </button>
    );
  }

  return (
    <details className="account-menu" ref={menuRef} onToggle={(event) => { if (event.target === event.currentTarget) setCheckInOpen(event.currentTarget.open); }}>
      <summary aria-label="Open account menu"><User className="signed-in-person" aria-hidden="true" /></summary>
      <div className="account-popover">
        <p className="account-email">{auth.user.email}</p>
        <DeviceSync userId={auth.user.id} />
        {checkInOpen && <AccountPetalInspiration key={`nourishing:${auth.user.id}`} userId={auth.user.id} />}
        {checkInOpen && <AccountDailyCheckIn key={auth.user.id} userId={auth.user.id} onOpenWeek={() => { if (menuRef.current) menuRef.current.open = false; openWeek(); }} />}
        {checkInOpen && <AccountReminders key={`reminders:${auth.user.id}`} userId={auth.user.id} />}
        <button className="account-signout" type="button" onClick={auth.signOut}>
          <LogOut aria-hidden="true" />
          Sign out
        </button>
      </div>
    </details>
  );
};

const AboutContent = () => <>
  <p>Willow is a personal sanctuary for whatever is on your mind. Through thoughtful conversation, quiet moments and simple practices, it helps you clear what’s getting in the way, reconnect with yourself, find clarity about what matters, and move forward in a way that feels right for you.</p>
  <p><strong>Behind Willow's gentle, personalized approach is a deeper purpose.</strong> Inspired by Dr. Kelly Turner's research into the ten key factors associated with remarkable healing journeys, Willow naturally weaves these elements into your experience—without making it feel like a program or a checklist.</p>
  <p>Whether you're finding more joy, strengthening relationships, releasing difficult emotions, reconnecting with purpose, or simply making space for yourself, Willow helps you explore the things that can meaningfully support your health and wellbeing.</p>
  <p><strong>And the best part? By simply nurturing what matters to you, you're effortlessly supporting better health along the way—guided by research into the powerful connections between how we live, how we feel, and our wellbeing.</strong></p>
  <p><strong>The beauty is in its simplicity.</strong> You come as you are, with whatever is on your mind. No complicated routines or big commitments—just small, meaningful moments that naturally become part of your wellbeing.</p>
  <p><em>Small moments. Meaningful shifts. A healthier, more connected you.</em></p>
</>;

const MainMenu = ({ onHome, onArchive, auth, onSignIn }) => {
  const [favouriteQuotesOpen, setFavouriteQuotesOpen] = useState(false);
  const [selectedVoice, setVoice] = useVoicePreference();
  const menuRef = useRef(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const sampleAudioRef = useRef(null);
  const [sampleVoice, setSampleVoice] = useState(null);
  const [sampleStatus, setSampleStatus] = useState('');
  const stopSample = useCallback(() => {
    const audio = sampleAudioRef.current;
    sampleAudioRef.current = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
    setSampleVoice(null);
    setSampleStatus('');
    setVoicePreviewActive(false);
  }, []);
  const playSample = async (voice) => {
    stopSample();
    setVoice(voice);
    const audio = new Audio(`/audio/voices/${voice}.mp3`);
    sampleAudioRef.current = audio;
    audio.playbackRate = getVoicePlaybackRate(voice);
    setSampleVoice(voice);
    setSampleStatus(`Loading ${SPEAKER_VOICES.find((option) => option.id === voice).name} sample…`);
    setVoicePreviewActive(true);
    const failed = () => {
      if (sampleAudioRef.current !== audio) return;
      stopSample();
      setSampleStatus('Could not play the sample. Select a voice to try again.');
    };
    audio.onended = () => {
      if (sampleAudioRef.current === audio) stopSample();
    };
    audio.onerror = failed;
    try {
      await audio.play();
      if (sampleAudioRef.current === audio) {
        setSampleStatus(`Playing ${SPEAKER_VOICES.find((option) => option.id === voice).name} sample`);
      }
    } catch {
      failed();
    }
  };
  useEffect(() => stopSample, [stopSample]);
  useEffect(() => {
    const closeOutside = (event) => {
      if (menuRef.current?.open && !menuRef.current.contains(event.target)) {
        stopSample();
        menuRef.current.open = false;
      }
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        stopSample();
        if (menuRef.current) menuRef.current.open = false;
        setAboutOpen(false);
        setPrivacyOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [stopSample]);
  const choose = (action) => { stopSample(); menuRef.current.open = false; action(); };
  return <>
    {favouriteQuotesOpen && <FavouriteQuotesWindow onClose={() => setFavouriteQuotesOpen(false)} />}
    <details className="main-menu" ref={menuRef} onToggle={(event) => {
      if (event.target === event.currentTarget && !event.currentTarget.open) {
        stopSample();
        const notes = event.currentTarget.querySelector('.menu-notes');
        if (notes) notes.open = false;
      }
    }}>
      <summary aria-label="Open Willow menu"><Menu aria-hidden="true" /></summary>
      <nav className="main-menu-items" aria-label="Willow navigation">
        <button type="button" onClick={() => choose(onHome)}><Home aria-hidden="true" />Home</button>
        <button type="button" onClick={() => choose(() => setAboutOpen(true))}><Info aria-hidden="true" />About</button>
        <details className="menu-voice-settings" onToggle={(event) => {
          if (!event.currentTarget.open) stopSample();
        }}>
          <summary><Volume2 aria-hidden="true" />Change voice<small>{SPEAKER_VOICES.find((voice) => voice.id === selectedVoice)?.name}</small></summary>
          <fieldset>
            <legend className="sr-only">Willow's voice</legend>
            {SPEAKER_VOICES.map((voice) => (
              <label key={voice.id}>
                <input type="radio" name="willow-speaker-voice" value={voice.id}
                  checked={selectedVoice === voice.id}
                  onChange={() => void playSample(voice.id)}
                  onClick={() => { if (selectedVoice === voice.id) void playSample(voice.id); }} />
                {voice.name}
              </label>
            ))}
          </fieldset>
          <p role="status">{sampleStatus || 'Select a voice to hear a sample.'}</p>
          {sampleVoice && <button type="button" onClick={stopSample}>Stop sample</button>}
          <p>AI-generated voice · Nova plays at 1.1×</p>
        </details>
        <MenuNotes key={auth.user?.id ?? 'guest'} userId={auth.user?.id} onChoose={choose} />
        <button type="button" onClick={() => choose(() => setFavouriteQuotesOpen(true))}><Heart className="favourite-quotes-menu-heart" aria-hidden="true" />My Favourite Quotes</button>
        <button type="button" onClick={() => choose(onArchive)}><ArchiveIcon aria-hidden="true" />Archive</button>
        <button type="button" onClick={() => choose(() => setDownloadOpen(true))}><Download aria-hidden="true" />Download content</button>
        <button type="button" onClick={() => choose(() => setPrivacyOpen(true))}><ShieldCheck aria-hidden="true" />Privacy Policy</button>
        <button type="button" disabled={auth.loading} onClick={() => choose(auth.user ? auth.signOut : onSignIn)}>
          {auth.user ? <LogOut aria-hidden="true" /> : <User aria-hidden="true" />}
          {auth.user ? 'Sign out' : 'Sign in'}
        </button>
      </nav>
    </details>
    {downloadOpen && <Suspense fallback={null}><DownloadContent key={auth.user?.id ?? 'guest'} userId={auth.user?.id} onClose={() => setDownloadOpen(false)} /></Suspense>}
    {aboutOpen && <div className="willow-about-overlay" onClick={() => setAboutOpen(false)}>
      <section className="willow-about-dialog" role="dialog" aria-modal="true" aria-labelledby="menu-about-heading" onClick={(e) => e.stopPropagation()}>
        <button className="willow-about-close" type="button" autoFocus aria-label="Close about Willow" onClick={() => setAboutOpen(false)}><X aria-hidden="true" /></button>
        <h2 id="menu-about-heading">About Willow</h2>
        <AboutContent />
      </section>
    </div>}
    {privacyOpen && <div className="signin-privacy-overlay" onClick={() => setPrivacyOpen(false)}>
      <section className="signin-privacy-dialog" role="dialog" aria-modal="true" aria-label="Privacy Policy"
        onClick={(event) => event.stopPropagation()} onKeyDown={(event) => {
          if (event.key === 'Tab') { event.preventDefault(); event.currentTarget.querySelector('button')?.focus(); }
        }}>
        <button className="signin-info-close" type="button" autoFocus aria-label="Close Privacy Policy" onClick={() => setPrivacyOpen(false)}><X aria-hidden="true" /></button>
        <span className="privacy-shield" aria-hidden="true"><ShieldCheck /></span>
            <p>Our commitment is to keep your data secure and protected to the highest standards. ...</p>
      </section>
    </div>}
  </>;
};

const NavigationContext = React.createContext({ canGoBack: false, goBack: () => {}, openWeek: () => {} });

const HomeButton = ({ onHome }) => {
  const { canGoBack, goBack } = React.useContext(NavigationContext);
  return <>
    <button className="home-button" type="button" onClick={canGoBack ? onHome : goBack} aria-label={canGoBack ? 'Return to home page' : 'Go back'}>
      {canGoBack ? <Home aria-hidden="true" /> : <ArrowLeft aria-hidden="true" />}
    </button>
    {canGoBack && <button className="home-button back-button" type="button" onClick={goBack} aria-label="Go back">
      <ArrowLeft aria-hidden="true" />
    </button>}
  </>;
};

const WillowLogo = ({ showAboutLink = false, secondaryAction, children }) => {
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (!aboutOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [aboutOpen]);

  return (
    <>
      <div className="intro-hero">
      <h1 className="willow-logo">
        <button
          className="willow-title-button"
          type="button"
          onClick={() => setAboutOpen(true)}
          aria-label="About Willow"
        >
          <span className="willow-word">Willow</span>
          <span className="leaf-mark" aria-hidden="true">
            <Leaf size={152} strokeWidth={4.8} />
          </span>
        </button>
      </h1>
      {children}
      </div>

      {showAboutLink && (
        <div className="intro-secondary-actions">
          <div className="intro-secondary-links">{secondaryAction}</div>
        <div className="intro-about">
          <button type="button" onClick={() => setAboutOpen(true)}>
            <Lightbulb aria-hidden="true" /><span>About Willow</span>
          </button>
        </div>
        </div>
      )}
      {aboutOpen && createPortal(
        <div className="willow-about-overlay" onMouseDown={() => setAboutOpen(false)}>
          <section
            className="willow-about-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="willow-about-heading"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="willow-about-close"
              type="button"
              onClick={() => setAboutOpen(false)}
              aria-label="Close about Willow"
              autoFocus
            >
              <X aria-hidden="true" />
            </button>
            <h2 id="willow-about-heading">About Willow</h2>
            <AboutContent />
          </section>
        </div>,
        document.body,
      )}
    </>
  );
};

const LandingWelcomeMessage = ({ userId, conversation, authLoading }) => {
  const {quote:dailyQuote,pending}=useDailyLandingQuote(userId,conversation);
  return (
<header className="intro-heading">
          {authLoading || pending ? <div className="intro-quote-loading" role="status" aria-label="Loading today’s quote" /> : dailyQuote ? <figure className="intro-daily-quote">
            <blockquote>“{dailyQuote.text}”<QuoteHeart quote={dailyQuote} /></blockquote>
            <figcaption>— {dailyQuote.author}</figcaption>
          </figure> : <>
          <h2>A little clarity can change a lot.</h2>
          <p>Whatever’s on your mind, Willow helps you work through what’s holding you back and move toward what helps you thrive.</p>
          </>}
        </header>
  );
};

const IntroPage = ({
  onBreak,
  onClearing,
  onGrounding,
  onTakeStep,
  onKeepOnTrack,
  onThoughtSubmit,
  resumeConversation,
  onResumeConversation,
  auth,
  onSignIn,
}) => {
  const [thought, setThought] = useState('');
  const { speaker } = useAudioModes();
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const stopDictation = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onend = null;
      recognition.onerror = null;
      recognition.abort();
    }
    setListening(false);
  }, []);
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden && recognitionRef.current) {
        stopDictation();
        setMicrophoneEnabled(false);
      }
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      stopDictation();
    };
  }, [stopDictation]);

  const toggleDictation = () => {
    if (recognitionRef.current) {
      stopDictation();
      setMicrophoneEnabled(false);
      setVoiceStatus('Microphone off. You can edit your message before sending.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceStatus('Voice input isn’t supported in this browser. You can type your message instead.');
      return;
    }
    const recognition = new Recognition();
    const startingThought = thought.trim();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || 'en-US';
    recognitionRef.current = recognition;
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const transcript = Array.from(event.results, (result) => result[0].transcript).join(' ').trim();
      setThought([startingThought, transcript].filter(Boolean).join(' '));
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
      setMicrophoneEnabled(false);
      setVoiceStatus('Microphone off. You can edit your message before sending.');
    };
    recognition.onerror = (event) => {
      stopDictation();
      setMicrophoneEnabled(false);
      setVoiceStatus(event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Microphone access was blocked. Allow it in your browser settings, or type your message.'
        : 'Voice input stopped. Try the microphone again, or type your message.');
    };
    try {
      recognition.start();
      setListening(true);
      setMicrophoneEnabled(true);
      setVoiceStatus('Listening… Speak your thought, then use the arrow to send.');
    } catch {
      stopDictation();
      setMicrophoneEnabled(false);
      setVoiceStatus('Voice input couldn’t start. Try again, or type your message.');
    }
  };

  const submitThought = (event) => {
    event.preventDefault();
    const trimmedThought = thought.trim();
    if (trimmedThought) {
      stopDictation();
      onThoughtSubmit(trimmedThought);
    }
  };

  return (
    <main className="page intro-page">
      <AccountButton auth={auth} onSignIn={onSignIn} />
      <section className="intro-content">
        <div className="intro-content-scaled">
        <WillowLogo showAboutLink secondaryAction={<>
          {resumeConversation && <button className="intro-track-button intro-resume-button" type="button" onClick={onResumeConversation}><MessageCircle aria-hidden="true" /><span><strong>Pick up where we left off</strong></span></button>}
          <button className="intro-track-button" type="button" onClick={onKeepOnTrack}>
            <CalendarCheck aria-hidden="true" />
            <span><strong>Keep me on track</strong><small>Stay consistent.</small></span>
          </button>
        </>}>
        <p className="tagline"><span>Clear the way. Reconnect with yourself. Reveal your light.</span></p>
        <LandingWelcomeMessage
          key={!auth.loading && !auth.isGuest ? auth.user?.id ?? 'welcome' : 'welcome'}
          userId={!auth.loading && !auth.isGuest ? auth.user?.id : null}
          conversation={resumeConversation}
          authLoading={auth.loading}
        />
        </WillowLogo>
        <div className="intro-thought">
          <form className="intro-thought-field" onSubmit={submitThought}>
            <input
              type="text"
              value={thought}
              onChange={(event) => {
                if (recognitionRef.current) { stopDictation(); setMicrophoneEnabled(false); setVoiceStatus('Microphone off while you edit.'); }
                setThought(event.target.value);
              }}
              placeholder="What’s on your mind?"
              aria-label="What’s on your mind?"
            />
            <div className="intro-input-tools">
              <button type="button" className="intro-audio-button" onClick={toggleDictation} aria-pressed={listening} aria-label={listening ? 'Stop microphone' : 'Use microphone to dictate your message'} title={listening ? 'Stop microphone' : 'Dictate your message'}>
                {listening ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
              </button>
              <button type="button" className="intro-audio-button" onClick={() => { setSpeakerEnabled(!speaker); setVoiceStatus(speaker ? 'Spoken replies off.' : 'Willow will read its replies aloud after you send your message.'); }} aria-pressed={speaker} aria-label={speaker ? 'Turn spoken replies off' : 'Turn spoken replies on'} title={speaker ? 'Turn spoken replies off' : 'Hear Willow’s replies'}>
                {speaker ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
              </button>
            <button type="submit" disabled={!thought.trim()} aria-label="Share what’s on your mind">
              <ArrowRight aria-hidden="true" />
            </button>
            </div>
          </form>
          {voiceStatus && <p className="intro-voice-status" role="status">{voiceStatus}</p>}
          <nav className="intro-quick-actions" aria-label="Quick practices">
            <section className="intro-rest-group" aria-labelledby="intro-rest-heading">
              <h3 className="intro-group-heading" id="intro-rest-heading">Reset &amp; Reground</h3>
              <div className="intro-rest-actions">
            {[
              { href: '#take-a-break', onClick: onBreak, Icon: Leaf, title: 'Take a break', caption: 'A moment for you' },
              { href: '#clearing', onClick: onClearing, Icon: Cloud, title: <>Clear my<br />mind</>, caption: 'Make sense of things' },
              { href: '#grounding', onClick: onGrounding, Icon: Heart, title: <>Find my<br />balance</>, caption: 'Feel more grounded' },
            ].map(({ href, onClick, Icon, title, caption, className }) => (
              <a key={href} className={className} href={href} onClick={(event) => { event.preventDefault(); onClick(); }}>
                <span className="intro-action-icon"><Icon aria-hidden="true" /></span>
                <strong>{title}</strong>
                <small>{caption}</small>
              </a>
            ))}
              </div>
            </section>
            <section className="intro-nourish-group" aria-labelledby="intro-nourish-heading">
              <h3 className="intro-group-heading" id="intro-nourish-heading">Nourish &amp; Flourish</h3>
              <a className="intro-meaning-card" href="#take-a-step" onClick={(event) => { event.preventDefault(); onTakeStep(); }}>
                <span className="intro-action-icon"><Sparkles aria-hidden="true" /></span>
                <strong>Surprise me<br />with meaning</strong>
                <small>Nourish what matters</small>
              </a>
            </section>
          </nav>
        </div>
        </div>
      </section>
    </main>
  );
};

const BreakChoicePage = ({ onBack, onChat, onSilence, auth, onSignIn }) => (
  <main className="page break-support-page">
    <AccountButton auth={auth} onSignIn={onSignIn} />
    <HomeButton onHome={onBack} />
    <section className="break-choice-content" aria-labelledby="break-choice-heading">
      <header className="break-support-heading">
        <p>TAKE A BREAK</p>
        <h1 id="break-choice-heading">Let’s take<br />a moment…</h1>
        <div className="break-choice-intro">A little space for you, right now.<br />Choose what feels right.</div>
      </header>
      <div className="break-choice-actions">
        <FavouritePractices key={auth.user?.id ?? 'guest'} userId={auth.user?.id}>
          <button type="button" onClick={onSilence}>
            <span className="break-choice-badge rest"><Sun aria-hidden="true" /></span>
            <span className="break-choice-label"><strong>Five minute rest</strong><small>A little space to reset</small></span>
            <ArrowRight aria-hidden="true" />
          </button>
          <button type="button" onClick={onChat}>
            <span className="break-choice-badge chat"><Leaf aria-hidden="true" /></span>
            <span className="break-choice-label"><strong>Share what’s on your mind</strong><small>Clear what’s taking up space</small></span>
            <ArrowRight aria-hidden="true" />
          </button>
        </FavouritePractices>
      </div>
    </section>
  </main>
);

const BreakSupportPage = ({
  onBack,
  initialMessage,
  entryContext,
  mode,
  savedConversation,
  onConversationChanged,
  auth,
  onSignIn,
}) => (
  <main className="page break-support-page">
    <AccountButton auth={auth} onSignIn={onSignIn} />
    <HomeButton onHome={onBack} />
    <BreakSupport
        onHome={onBack}
        entryContext={entryContext}
        initialMessage={initialMessage}
        mode={mode}
        savedConversation={savedConversation}
        userId={auth.user?.id ?? null}
        onConversationChanged={onConversationChanged}
    />
  </main>
);

const GROUNDING_OPTIONS = [
  { label: 'My mind won’t stop', detail: 'Reduce cognitive noise' },
  { label: 'I feel anxious or jittery', detail: 'Settle activation' },
  { label: 'I feel disconnected', detail: 'Reconnect through the senses' },
  { label: 'I’m overwhelmed', detail: 'Reduce inputs and decisions' },
  { label: 'I feel scattered', detail: 'Orient your attention' },
  { label: 'I don’t feel like myself', detail: 'Reconnect with identity and values' },
];

const GroundingPage = ({ onHome, onSelect, auth, onSignIn }) => (
  <main className="page grounding-page">
    <AccountButton auth={auth} onSignIn={onSignIn} />
    <HomeButton onHome={onHome} />
    <section className="grounding-content" aria-labelledby="grounding-heading">
      <header>
        <p className="meditation-eyebrow">GROUNDING</p>
        <h1 id="grounding-heading">What does grounded mean right now?</h1>
        <p>Choose what feels closest. You don’t need to explain it yet.</p>
      </header>
      <div className="grounding-options">
        {GROUNDING_OPTIONS.map((option) => (
          <button type="button" key={option.label} onClick={() => onSelect(option.label)}>
            <span>{option.label}</span>
            <small>{option.detail}</small>
            <ArrowRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  </main>
);

const MATTERS_PETALS = [
  { choice: 'Feeling connected', Icon: Users, highlightTint: '#f6b778', highlightColor: '#dc792e' },
  { choice: 'Energy & vitality', Icon: Sprout, highlightTint: '#cde499', highlightColor: '#96ba46' },
  { choice: 'Joy & enjoyment', Icon: Sun, highlightTint: '#fde683', highlightColor: '#ecbe3e' },
  { choice: 'Peace of mind', Icon: Leaf, highlightTint: '#dfc7f0', highlightColor: '#ac7cc3' },
  { choice: 'Meaning & purpose', Icon: Heart, highlightTint: '#efa3a3', highlightColor: '#bf5056' },
  { choice: 'Managing everyday life', Icon: ListChecks, highlightTint: '#bde4f5', highlightColor: '#68b6d2' },
];

const MattersPage = ({ onHome, onConversationChanged, auth, onSignIn }) => {
  const { pinnedIds } = usePetalPin();
  const wholeSelfDialog = useRef(null);
  const [petalView, setPetalView] = useState('fresh');
  const welcomeDialog = useRef(null);
  useEffect(() => {
    if (welcomeDialog.current && !welcomeDialog.current.open) welcomeDialog.current.showModal();
  }, []);
  const chooseWelcomeView = view => {
    setPetalView(view);
    welcomeDialog.current?.close();
  };
  const [pinnedPetal, setPinnedPetal] = useState(null);
  const [explorationTarget, setExplorationTarget] = useState(null);
  const explorationClose = useRef(null);
  const explorationTrigger = useRef(null);
  const closeExploration = useCallback(() => {
    setExplorationTarget(null);
    requestAnimationFrame(() => {
      const trigger = explorationTrigger.current;
      const target = trigger?.element?.isConnected ? trigger.element : document.querySelector(`.matters-petal-button[data-petal="${CSS.escape(trigger?.choice ?? '')}"]`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }, []);
  useEffect(() => {
    if (!explorationTarget) return;
    explorationClose.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const panel = explorationClose.current?.closest('.petal-exploration-panel');
      const bounds = panel?.getBoundingClientRect();
      if (bounds && (bounds.top < 16 || bounds.bottom > window.innerHeight - 16)) panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    const onEscape = event => { if (event.key === 'Escape') closeExploration(); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [explorationTarget, closeExploration]);
  const openExploration = target => {
    explorationTrigger.current = { element: document.activeElement, choice: target.choice };
    setExplorationTarget(target);
  };
  const continueAction = item => openExploration({ item, choice: item.petal });
  const highlightedPetal = explorationTarget?.choice ?? (petalView === 'fresh' ? null : pinnedPetal);
  const exploration = explorationTarget && <aside className="petal-exploration-panel" data-exploration-petal={explorationTarget.item ? undefined : explorationTarget.choice} aria-label={explorationTarget.tuneIn ? 'Help me tune in' : explorationTarget.item ? 'Explore pinned action' : `Explore ${explorationTarget.choice}`}>
    <button ref={explorationClose} type="button" className="petal-exploration-close" aria-label="Close petal exploration" onClick={closeExploration}><X aria-hidden="true" /></button>
    <Suspense fallback={<p role="status">Opening your exploration…</p>}>
      {explorationTarget.tuneIn ? <div className="embedded-discovery discovery-page"><section className="discovery-content"><h1>Help me tune in</h1><div className="pinned-inline-chat"><BreakSupport mode="core" userId={auth.user?.id ?? null} entryContext={{ activity: 'Help me tune in', selection: 'What needs attention today' }} onHome={closeExploration} onConversationChanged={onConversationChanged} /></div></section></div>
        : explorationTarget.item ? <PinnedActionDiscovery embedded key={`${explorationTarget.item.id}:${auth.user?.id ?? 'guest'}`} item={explorationTarget.item} userId={auth.user?.id ?? null} onConversationChanged={onConversationChanged} onBack={closeExploration} onHome={closeExploration} />
        : explorationTarget.choice === 'Managing everyday life' ? <ManagingLifePage embedded userId={auth.user?.id} onConversationChanged={onConversationChanged} onBack={closeExploration} onHome={closeExploration} />
        : <MeaningDiscovery embedded key={`${explorationTarget.choice}:${auth.user?.id ?? 'guest'}`} choice={explorationTarget.choice} userId={auth.user?.id} onConversationChanged={onConversationChanged} onBack={closeExploration} onHome={closeExploration} />}
    </Suspense>
  </aside>;
  const flowerId = useId().replace(/:/g, '');
  const flower = (
    <div className="matters-wheel matters-wheel-explore" role="group" aria-label="Explore what matters to you">
        <svg className="matters-petals" viewBox="0 0 500 500" aria-hidden="true">
          <defs>{['#ed9950', '#b9c78c', '#edce7e', '#cbb4d3', '#d67d7d', '#a5cfdc'].map((color, index) => <React.Fragment key={color}>
            <radialGradient id={`${flowerId}-${index}`} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor="#fffdf6" /><stop offset="1" stopColor={color} /></radialGradient>
            <radialGradient id={`${flowerId}-bright-${index}`} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor="#fffef8" /><stop offset=".32" stopColor={MATTERS_PETALS[index].highlightTint} /><stop offset=".95" stopColor={MATTERS_PETALS[index].highlightColor} /></radialGradient>
          </React.Fragment>)}</defs>
          {MATTERS_PETALS.map(({ choice }, index) => <path key={choice} className={`matters-petal matters-petal-${index}${highlightedPetal === choice ? ' is-pinned-origin' : ''}`} style={{ fill: `url(#${flowerId}-${highlightedPetal === choice ? 'bright-' : ''}${index})` }} transform={`rotate(${index * 60} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
        </svg>
        {MATTERS_PETALS.map(({ choice, Icon }, index) => (
          <button data-petal={choice} className={`matters-petal-button${highlightedPetal === choice ? ' is-pinned-origin' : ''}`} aria-label={explorationTarget?.choice === choice ? `${choice} — currently exploring` : petalView !== 'fresh' && pinnedPetal === choice ? `${choice} — source of your pinned action` : undefined} aria-pressed={explorationTarget?.choice === choice} style={{ '--petal-angle': `${index * 60}deg`, '--label-angle': `${-index * 60}deg` }} key={choice} type="button" onClick={() => openExploration({ choice })}>
            <span className="matters-petal-label"><span className="matters-petal-symbol"><Icon aria-hidden="true" />{petalView !== 'fresh' && pinnedPetal === choice && <Pin className="matters-pinned-origin-mark" aria-hidden="true" />}</span><span>{choice}</span><span className="matters-petal-explore">Explore <ChevronRight aria-hidden="true" /></span></span>
          </button>
        ))}
        <button type="button" className="matters-wheel-center" aria-haspopup="dialog" onClick={() => wholeSelfDialog.current?.showModal()}><Leaf aria-hidden="true" /><span>Nourishing<br />Your Whole<br />Self</span></button>
      </div>
  );
  return (
  <main className={`page matters-page ${petalView === 'mine' ? 'my-petals-page' : ''}`}>
    <AccountButton auth={auth} onSignIn={onSignIn} />
    <HomeButton onHome={onHome} />
    <section className="matters-content" aria-labelledby="matters-heading">
      <h1 id="matters-heading">Move towards what matters</h1>
      <p className="matters-question">Follow your curiosity, wherever it leads you.</p>
      <div className="petal-view-toggle" role="group" aria-label="Petal view">
        <button type="button" aria-pressed={petalView === 'fresh'} onClick={() => { setExplorationTarget(null); setPetalView('fresh'); }}><Sprout aria-hidden="true" />Explore afresh</button>
        <button type="button" aria-pressed={petalView === 'explore'} onClick={() => { setExplorationTarget(null); setPetalView('explore'); }}><Leaf aria-hidden="true" />{pinnedIds.length ? 'My pinned petals' : 'Explore petals'}</button>
        <button type="button" aria-pressed={petalView === 'mine'} onClick={() => { setExplorationTarget(null); setPetalView('mine'); }}><User aria-hidden="true" />All of my petals</button>
      </div>
      <MyPetals key={auth.user?.id ?? 'guest'} userId={auth.user?.id} flower={flower} exploration={exploration} exploringPetal={explorationTarget?.item ? null : explorationTarget?.choice} exploringActionId={explorationTarget?.item?.id} onContinue={continueAction} onPinnedPetalChange={setPinnedPetal} pinnedOnly={petalView !== 'mine'} freshOnly={petalView === 'fresh'} />
      <div className="matters-divider" aria-hidden="true"><Leaf /></div>
    </section>
    <dialog ref={welcomeDialog} className="whole-self-dialog matters-welcome-dialog" aria-labelledby="matters-welcome-heading" aria-describedby="matters-welcome-intro">
      <div className="whole-self-dialog-content">
        <h2 id="matters-welcome-heading">Move towards what matters</h2>
        <p id="matters-welcome-intro" className="matters-welcome-intro">For a moment, set aside what you think you should be doing.</p>
        <h3>What is asking for your attention today?</h3>
        <p>As you explore the petals, notice what draws you in. Trust what resonates, even if you don't quite understand why.</p>
        <p className="matters-welcome-permission">There is no right or wrong place to begin.</p>
        <div className="matters-welcome-choices">
          <button type="button" onClick={() => chooseWelcomeView('fresh')} autoFocus><Sprout aria-hidden="true" />Explore afresh</button>
          <button type="button" onClick={() => chooseWelcomeView('explore')}><Leaf aria-hidden="true" />My pinned petals</button>
          <button type="button" onClick={() => chooseWelcomeView('mine')}><User aria-hidden="true" />All of my petals</button>
        </div>
        <div className="matters-welcome-tune-in">
          <p>Not sure what you need right now?</p>
          <button type="button" onClick={() => { chooseWelcomeView('fresh'); openExploration({ tuneIn: true }); }}><Compass aria-hidden="true" />Help me tune in</button>
        </div>
      </div>
    </dialog>
    <dialog ref={wholeSelfDialog} className="whole-self-dialog" aria-labelledby="whole-self-heading" onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="whole-self-dialog-content">
        <button type="button" className="whole-self-close" aria-label="Close Nourishing Your Whole Self" onClick={() => wholeSelfDialog.current?.close()} autoFocus><X aria-hidden="true" /></button>
        <Leaf className="whole-self-dialog-leaf" aria-hidden="true" />
        <h2 id="whole-self-heading">Nourishing Your Whole Self</h2>
        <p>Health is more than caring for the body. It's also about nurturing the connections, experiences, and choices that help us thrive. Inspired by Kelly Turner's ten healing factors, Willow helps you discover and strengthen what supports your wellbeing—from nourishing your body and finding peace of mind to cultivating joy, connection, and purpose. Through the selections on this page you are supported in these elements through , small, meaningful steps that can enrich one another, helping you build a life that feels healthier, fuller, and more your own.</p>
      </div>
    </dialog>
  </main>
  );
};

const MANAGING_LIFE_OPTIONS = [
  { title: 'Clear my mind', detail: 'Get everything out of my head.', Icon: Brain },
  { title: 'Get organized', detail: 'Sort through what needs to get done.', Icon: ListChecks },
  { title: 'Decide what to tackle first', detail: 'Find clarity among competing demands.', Icon: Compass },
  { title: 'Get started', detail: 'Move past procrastination or feeling stuck.', Icon: Footprints },
  { title: 'Stay focused', detail: 'Make progress without getting distracted.', Icon: Timer },
];

const ManagingLifePage = ({ onHome, onBack, onSelect, auth, onSignIn, embedded = false, userId, onConversationChanged }) => {
  const [selection, setSelection] = useState(null);
  const Container = embedded ? 'div' : 'main';
  if (embedded && selection) return <div className="embedded-discovery discovery-page"><section className="discovery-content">
    <button className="discovery-text-button" type="button" onClick={() => setSelection(null)}>Back to choices</button>
    <h1>{selection}</h1>
    <div className="pinned-inline-chat"><BreakSupport key={selection} mode="core" userId={userId} initialMessage={selection} entryContext={{ activity: 'Managing life', selection }} onHome={onHome} onConversationChanged={onConversationChanged} /></div>
  </section></div>;
  return <Container className={embedded ? 'embedded-discovery managing-life-page' : 'page managing-life-page'}>
    {!embedded && <><AccountButton auth={auth} onSignIn={onSignIn} /><TrackingNavigation onBack={onBack} onHome={onHome} /></>}
    <section className="managing-life-content" aria-labelledby="managing-life-heading">
      <h1 id="managing-life-heading">Take care of what needs doing</h1>
      <p className="managing-life-intro">Sometimes what you need most is simply to get organized, finish your work, make appointments, clear your inbox or get things off your mind. Accomplishing these things can itself contribute significantly to wellbeing.</p>
      <h2>What would help you right now?</h2>
      <div className="managing-life-options">
        {MANAGING_LIFE_OPTIONS.map(({ title, detail, Icon }) => (
          <button type="button" key={title} onClick={() => embedded ? setSelection(title) : onSelect(title)}>
            <Icon aria-hidden="true" />
            <span><strong>{title}</strong><small>{detail}</small></span>
            <ChevronRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  </Container>;
};

const TRACKING_OPTIONS = [
  { title: 'Nourishing what matters', detail: 'e.g., connection, joy, meaning and purpose', Icon: Heart },
  { title: 'A daily habit', detail: 'e.g., movement, meditation', Icon: Leaf },
];

const TrackingNavigation = ({ onBack, onHome }) => (
  <nav className="tracking-navigation" aria-label="Page navigation">
    <button className="home-button back-button" type="button" onClick={onBack} aria-label="Go back"><ArrowLeft aria-hidden="true" /></button>
    <button className="home-button" type="button" onClick={onHome} aria-label="Return to home page"><Home aria-hidden="true" /></button>
  </nav>
);

const TrackingLoading = ({ onBack, onHome }) => (
  <main className="page tracking-page"><TrackingNavigation onBack={onBack} onHome={onHome} /><section className="tracking-content"><p role="status">Loading your saved updates…</p></section></main>
);

const KeepOnTrackPage = ({ onBack, onHome, onContinue }) => {
  return (
    <main className="page tracking-page">
      <section className="tracking-content tracking-selection" aria-labelledby="tracking-heading">
        <TrackingNavigation onBack={onBack} onHome={onHome} />
        <h1 id="tracking-heading">What would you like support staying consistent with?</h1>
        <div className="matters-divider tracking-divider" aria-hidden="true"><Leaf /></div>
          <div className="tracking-options" role="group" aria-label="Choose what you’d like support staying consistent with">
            {TRACKING_OPTIONS.map(({ title, detail, Icon }) => (
              <button type="button" className="tracking-option" key={title} onClick={() => onContinue(title)}>
                <span className="tracking-option-icon"><Icon aria-hidden="true" /></span>
                <span><strong>{title}</strong><small>{detail}</small></span>
                <span className="tracking-option-arrow"><ArrowRight aria-hidden="true" /></span>
              </button>
            ))}
          </div>
      </section>
    </main>
  );
};

const PersonalReminderPage = ({ kind, userId, onBack, onHome }) => {
  const storageKey = `willow-${kind}-reminder:${userId ?? 'guest'}`;
  const { value: reminder, update: setReminder, loading, status } = useTrackingRecord(kind, userId, null, storageKey);
  const [editing, setEditing] = useState(false);
  const isEditing = editing || !reminder;
  const Icon = Heart;

  const saveReminder = (event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = fields.get('reminder').trim();
    if (!text) return;
    const next = { text, reason: fields.get('reason').trim() };
    setReminder(next);
    setEditing(false);
  };

  if (loading) return <TrackingLoading onBack={onBack} onHome={onHome} />;

  return (
    <main className="page tracking-page">
      <section className="tracking-content reminder-content" aria-labelledby="reminder-heading">
        <TrackingNavigation onBack={onBack} onHome={onHome} />
        <div className="habit-section-heading">
          <h1 id="reminder-heading">Nourishing what matters</h1>
          {!isEditing && <button type="button" onClick={() => setEditing(true)}>Edit</button>}
        </div>
        {isEditing ? (
          <>
            <p className="reminder-guidance">What matters to you that you’d like to nourish? You might choose connection, joy, meaning and purpose, or making space for yourself.</p>
            <form className="habit-edit reminder-edit" onSubmit={saveReminder}>
              <label htmlFor="reminder-text">What I’d like to nourish is…</label>
              <textarea id="reminder-text" name="reminder" defaultValue={reminder?.text ?? ''} placeholder="Make more space for meaningful connection." required maxLength={1200} autoFocus />
              <label htmlFor="reminder-reason">Why does this matter to you? <span>(optional)</span></label>
              <textarea id="reminder-reason" name="reason" defaultValue={reminder?.reason ?? ''} placeholder="A few words to reconnect with your why." maxLength={1200} />
              <button className="tracking-continue" type="submit">Save my reminder<Check aria-hidden="true" /></button>
              {reminder && <button className="reminder-cancel" type="button" onClick={() => setEditing(false)}>Cancel</button>}
            </form>
          </>
        ) : (
          <>
            <div className="habit-focus reminder-card"><Icon aria-hidden="true" /><div><h2>What I’m nourishing</h2><p>{reminder.text}</p></div></div>
            {reminder.reason && <section className="reminder-reason"><h2 className="habit-section-title">Why it matters to me</h2><p>{reminder.reason}</p></section>}
            <p className="reminder-return">Come back to Keep me on track → Nourishing what matters whenever you’d like a reminder. You can update this as life changes.</p>
          </>
        )}
        <p className="reminder-storage" role="status">{status}</p>
      </section>
    </main>
  );
};

const habitDateKey = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const DailyHabitPage = ({ onBack, onHome, userId }) => {
  const storageKey = `willow-daily-habit:${userId ?? 'guest'}`;
  const { value: habit, update: setHabit, loading, status } = useTrackingRecord('habit', userId, {
    title: 'Daily movement', intention: 'A little each day to feel stronger and more grounded.', days: [], note: '',
  }, storageKey);
  const [editing, setEditing] = useState(false);
  const [goalEditor, setGoalEditor] = useState(null);
  if (loading) return <TrackingLoading onBack={onBack} onHome={onHome} />;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return { date, key: habitDateKey(date) };
  });

  return (
    <main className="page tracking-page">
      <section className="tracking-content habit-content" aria-labelledby="habit-heading">
        <TrackingNavigation onBack={onBack} onHome={onHome} />
        <div className="habit-section-heading"><h1 id="habit-heading">Your focus</h1><button type="button" onClick={() => setEditing(!editing)}>{editing ? 'Cancel' : 'Edit'}</button></div>
        {editing ? (
          <form className="habit-edit" onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            setHabit((current) => ({ ...current, title: fields.get('title').trim(), intention: fields.get('intention').trim() }));
            setEditing(false);
          }}>
            <label>Your habit<input name="title" defaultValue={habit.title} required maxLength={100} pattern=".*\S.*" /></label>
            <label>Why it matters<textarea name="intention" defaultValue={habit.intention} required maxLength={240} /></label>
            <button className="tracking-continue" type="submit">Save focus <Check aria-hidden="true" /></button>
          </form>
        ) : <div className="habit-focus"><Sprout aria-hidden="true" /><div><h2>{habit.title}</h2><p>{habit.intention}</p></div></div>}
        <h2 className="habit-section-title">Your rhythm</h2>
        <SortablePetalList className="habit-sortable-list" itemKind="goal" items={habitGoals(habit)} disabled={!!goalEditor || editing} onReorder={ids=>setHabit(current=>setHabitGoalOrder(current,ids))}>
        {(goal,handleProps) => {
          const completed = week.filter(({ key }) => goal.days.includes(key)).length;
          const percentage = Math.round(completed / 7 * 100);
          return <section className="habit-goal" key={goal.id} aria-label={goal.title}>
            <div className="habit-goal-heading"><button {...handleProps}><span aria-hidden="true">⠿</span></button><h3>{goal.title}</h3><button type="button" onClick={() => setGoalEditor({ id: goal.id, title: goal.title })} aria-label={`Edit ${goal.title}`}>Edit</button></div>
            {goalEditor?.id === goal.id && <form className="habit-goal-editor" onSubmit={(event) => {
              event.preventDefault();
              setHabit((current) => saveHabitGoal(current, goalEditor));
              setGoalEditor(null);
            }}>
              <label>What are you tracking?<input value={goalEditor.title} onChange={(event) => setGoalEditor({ ...goalEditor, title: event.target.value })} required maxLength={100} autoFocus /></label>
              <div><button type="submit" disabled={!goalEditor.title.trim()}>Save</button><button type="button" onClick={() => setGoalEditor(null)}>Cancel</button><button type="button" onClick={() => { setHabit((current) => deleteHabitGoal(current, goal.id)); setGoalEditor(null); }}>Delete</button></div>
            </form>}
        <div className="habit-week" role="group" aria-label={`${goal.title}: this week’s check-ins`}>
          {week.map(({ date, key }) => {
            const checked = goal.days.includes(key);
            const label = date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
            return <button key={key} type="button" disabled={date > today} aria-label={`${goal.title}: ${label}`} aria-pressed={checked} onClick={() => setHabit((current) => toggleGoalDay(current, goal.id, key))}>
              <span>{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1)}</span>
              <span className={`habit-day ${checked ? 'is-complete' : ''}`}>{checked && <Check aria-hidden="true" />}</span>
            </button>;
          })}
        </div>
        <p className="habit-count"><CalendarCheck aria-hidden="true" />{completed} of 7 days this week</p>
        <div className="habit-progress"><progress max="7" value={completed} aria-label={`${goal.title}: days completed this week`} /><strong>{percentage}%</strong></div>
          </section>;
        }}
        </SortablePetalList>
        {goalEditor && !habitGoals(habit).some((goal) => goal.id === goalEditor.id) && <form className="habit-goal-editor" onSubmit={(event) => {
          event.preventDefault();
          setHabit((current) => saveHabitGoal(current, goalEditor));
          setGoalEditor(null);
        }}>
          <label>What would you like to track?<input value={goalEditor.title} onChange={(event) => setGoalEditor({ ...goalEditor, title: event.target.value })} placeholder="e.g., Meditation or an evening walk" required maxLength={100} autoFocus /></label>
          <div><button type="submit" disabled={!goalEditor.title.trim()}>Add goal</button><button type="button" onClick={() => setGoalEditor(null)}>Cancel</button></div>
        </form>}
        {!goalEditor && <button className="habit-add-goal" type="button" onClick={() => setGoalEditor({ id: crypto.randomUUID(), title: '' })}>+ Add goal</button>}
        <div className="habit-reflection"><Sun aria-hidden="true" /><label><strong>Noticing a difference?</strong><textarea aria-label="How your habit is making a difference" placeholder="How are you feeling? Notice any small shifts?" value={habit.note} maxLength={500} onChange={(event) => setHabit((current) => ({ ...current, note: event.target.value }))} /></label></div>
        <p className="reminder-storage" role="status">{status}</p>
      </section>
    </main>
  );
};

const SilencePage = ({ onBack, auth, onSignIn }) => {
  const [secondsRemaining, setSecondsRemaining] = useState(300);
  const [isRunning, setIsRunning] = useState(false);
  const [activeTrack, setActiveTrack] = useState(null);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const timerRef = useRef(null);
  const silenceAudioRef = useRef(null);
  const natureAudioRef = useRef(null);
  const recordedTrackRef = useRef(null);

  const startSession = async (track) => {
    const audio = track === 'nature' ? natureAudioRef.current : silenceAudioRef.current;
    const otherAudio = track === 'nature' ? silenceAudioRef.current : natureAudioRef.current;
    if (!audio) return;
    otherAudio?.pause();
    if (otherAudio) otherAudio.currentTime = 0;
    if (activeTrack !== track || secondsRemaining === 0 || audio.ended) {
      audio.currentTime = 0;
      setSecondsRemaining(300);
      setPlaybackPosition(0);
    }
    try {
      await audio.play();
      setActiveTrack(track);
      setIsRunning(true);
      if (recordedTrackRef.current !== track) {
        recordedTrackRef.current = track;
        void recordActivity(track === 'nature' ? 'Five minute break · Nature' : 'Five minute break · Silence', auth.user?.id)
          .catch((error) => console.error('Unable to save break activity:', error));
      }
    } catch (error) {
      console.error(`Failed to start five minutes of ${track}:`, error);
      setIsRunning(false);
    }
  };

  const pauseSession = () => {
    const audio = activeTrack === 'nature' ? natureAudioRef.current : silenceAudioRef.current;
    audio?.pause();
    setIsRunning(false);
  };

  useEffect(() => {
    if (!isRunning) return undefined;
    timerRef.current = window.setInterval(() => {
      const activeAudio = activeTrack === 'nature' ? natureAudioRef.current : silenceAudioRef.current;
      const elapsed = activeAudio?.currentTime ?? 0;
      setPlaybackPosition(elapsed);
      setSecondsRemaining(Math.max(0, Math.ceil(300 - elapsed)));
    }, 250);
    return () => window.clearInterval(timerRef.current);
  }, [activeTrack, isRunning]);

  useEffect(
    () => () => {
      window.clearInterval(timerRef.current);
      silenceAudioRef.current?.pause();
      natureAudioRef.current?.pause();
    },
    [],
  );

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = String(secondsRemaining % 60).padStart(2, '0');
  const formatPlaybackTime = (time) => {
    const safeTime = Number.isFinite(time) ? Math.max(0, Math.floor(time)) : 0;
    return `${Math.floor(safeTime / 60)}:${String(safeTime % 60).padStart(2, '0')}`;
  };

  const seekSession = (event) => {
    const nextTime = Number(event.target.value);
    const audio = activeTrack === 'nature' ? natureAudioRef.current : silenceAudioRef.current;
    if (!audio || !Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setPlaybackPosition(nextTime);
    setSecondsRemaining(Math.max(0, Math.ceil(300 - nextTime)));
  };

  return (
    <main className="page silence-page">
      <AccountButton auth={auth} onSignIn={onSignIn} />
      <HomeButton onHome={onBack} />
      <section className="silence-content" aria-labelledby="silence-heading">
        <audio
          ref={silenceAudioRef}
          src="/audio/5_minutes_silence_then_bell.mp3"
          preload="none"
          onEnded={() => {
            recordedTrackRef.current = null;
            setSecondsRemaining(0);
            setPlaybackPosition(300);
            setIsRunning(false);
          }}
        />
        <audio
          ref={natureAudioRef}
          src="/audio/5_minute_water_then_bell.mp3"
          preload="none"
          onEnded={() => {
            recordedTrackRef.current = null;
            setSecondsRemaining(0);
            setPlaybackPosition(300);
            setIsRunning(false);
          }}
        />
        <h1 id="silence-heading">A five minute break</h1>
        <p>A gentle bell will ring after five minutes.</p>
        <p className="silence-invitation">Close your eyes and rest.</p>
        <div className="silence-timer" aria-live="polite">
          <span>{minutes}:{seconds}</span>
            <div className="silence-timeline">
              <span>{formatPlaybackTime(playbackPosition)}</span>
              <input
                type="range"
                min="0"
                max="300"
                step="0.1"
                value={Math.min(playbackPosition, 300)}
                onChange={seekSession}
                aria-label="Five minute break playback position"
              />
              <span>5:00</span>
            </div>
          <div className="silence-timer-actions">
            {[
              { track: 'nature', label: 'Sound bath', detail: 'Gentle stream', Icon: Leaf },
              { track: 'silence', label: 'Quiet', detail: 'No sound', Icon: Bell },
            ].map(({ track, label, detail, Icon }) => {
              const playing = isRunning && activeTrack === track;
              return (
                <div className={`silence-option ${track}`} key={track}>
                  <button
                    type="button"
                    aria-label={`${playing ? 'Pause' : 'Start'} ${label.toLowerCase()}`}
                    aria-pressed={playing}
                    onClick={playing ? pauseSession : () => void startSession(track)}
                  >
                    {playing ? <Pause aria-hidden="true" /> : <Icon aria-hidden="true" />}
                  </button>
                  <strong>{label}</strong>
                  <small>{detail}</small>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
};

const MeditationPage = ({ onBack, auth, onSignIn }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const activityRecordedRef = useRef(false);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        if (!activityRecordedRef.current) {
          activityRecordedRef.current = true;
          void recordActivity('Meditation · Field meditation', auth.user?.id)
            .catch((error) => console.error('Unable to save meditation activity:', error));
        }
      } catch (error) {
        console.error('Failed to start meditation audio:', error);
        setIsPlaying(false);
      }
      return;
    }

    audio.pause();
    setIsPlaying(false);
  };

  const leaveMeditation = (destination) => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlaying(false);
    destination();
  };

  return (
    <main className="page meditation-page">
      <AccountButton auth={auth} onSignIn={onSignIn} />
      <HomeButton onHome={() => leaveMeditation(onBack)} />

      <section className="meditation-content" aria-labelledby="meditation-heading">
        <p className="meditation-eyebrow">Clearing practice</p>
        <h1 id="meditation-heading">Field meditation</h1>
        <p>Settle in, soften your gaze, and let the guided current carry what you no longer need.</p>

        <div className="meditation-player">
          <audio
            ref={audioRef}
            src="/audio/clearing-meditation.mp3"
            preload="none"
            onEnded={() => {
              activityRecordedRef.current = false;
              setIsPlaying(false);
            }}
          />
          <button
            type="button"
            onClick={() => void togglePlayback()}
            aria-label={isPlaying ? 'Pause meditation' : 'Play meditation'}
          >
            {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'} meditation</span>
          </button>
        </div>
      </section>
    </main>
  );
};

const App = () => {
  const [step, setCurrentStep] = useState(0);
  const [pageHistory, setPageHistory] = useState([]);
  const setStep = useCallback((next) => {
    const target = typeof next === 'function' ? next(step) : next;
    if (target === step) return;
    setPageHistory((history) => [...history, step]);
    setCurrentStep(target);
  }, [step]);
  const goBack = useCallback(() => {
    if (!pageHistory.length) return;
    setCurrentStep(pageHistory.at(-1));
    setPageHistory((history) => history.slice(0, -1));
  }, [pageHistory]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const openArchive = useCallback(() => setArchiveOpen(true), []);
  const [entryContext, setEntryContext] = useState(null);
  const [pinnedDiscoveryItem, setPinnedDiscoveryItem] = useState(null);
  const [discoveryChoice, setDiscoveryChoice] = useState('Not sure yet');
  const closeArchive = useCallback(() => setArchiveOpen(false), []);
  const [initialThought, setInitialThought] = useState('');
  const [conversationMode, setConversationMode] = useState('break');
  const [activeConversation, setActiveConversation] = useState(null);
  const [resumeConversation, setResumeConversation] = useState(undefined);
  const [authOpen, setAuthOpen] = useState(false);
  const auth = useAuth();
  const openAuth = useCallback(() => setAuthOpen(true), []);
  const closeAuth = useCallback(() => setAuthOpen(false), []);
  const goHome = useCallback(() => {
    setCurrentStep(0);
    setPageHistory([]);
  }, []);
  const conversationChanged = useCallback(
    (conversation) => {
      if (!auth.user?.id) {
        setResumeConversation(null);
        return;
      }
      setResumeConversation(
        conversation?.user_id === auth.user.id ? conversation : null,
      );
    },
    [auth.user?.id],
  );

  useEffect(() => {
    if (auth.loading) return undefined;
    if (!auth.user?.id) {
      setResumeConversation(null);
      return undefined;
    }
    let active = true;
    setResumeConversation(getLocalLatestConversation(auth.user.id) ?? undefined);
    void getLatestConversation(auth.user.id).then((conversation) => {
      if (active) setResumeConversation(conversation);
    }).catch(()=>{if(active) setResumeConversation(getLocalLatestConversation(auth.user.id));});
    return () => {
      active = false;
    };
  }, [auth.loading, auth.user?.id]);

  const openPetalAction = (item, { explorePinned = false } = {}) => {
    setPinnedDiscoveryItem(item);
    setStep(14);
  };

  let page;
  if (step === 0) {
    page = (
      <IntroPage
        onBreak={() => {
          setActiveConversation(null);
          setEntryContext(null);
          setInitialThought('');
          setConversationMode('break');
          setStep(3);
        }}
        onClearing={() => {
          setStep(2);
        }}
        onGrounding={() => {
          setActiveConversation(null);
          setEntryContext(null);
          setStep(6);
        }}
        onTakeStep={() => {
          setActiveConversation(null);
          setEntryContext(null);
          setInitialThought('');
          setConversationMode('core');
          setStep(7);
        }}
        onThoughtSubmit={(thought) => {
          setActiveConversation(null);
          setEntryContext(null);
          setInitialThought(thought);
          setConversationMode('core');
          setStep(4);
        }}
        onKeepOnTrack={() => {
          setStep(8);
        }}
        resumeConversation={resumeConversation}
        onResumeConversation={() => {
          setInitialThought('');
          setConversationMode(resumeConversation.mode);
          setActiveConversation(resumeConversation);
          setStep(4);
        }}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  } else if (step === 2) {
    page = (
      <MeditationPage
        onBack={goHome}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  } else if (step === 3) {
    page = (
      <BreakChoicePage
        onBack={goHome}
        onChat={() => setStep(4)}
        onSilence={() => setStep(5)}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  } else if (step === 4) {
    page = (
      <BreakSupportPage
        onBack={goHome}
        entryContext={entryContext}
        initialMessage={initialThought}
        mode={conversationMode}
        savedConversation={activeConversation}
        onConversationChanged={conversationChanged}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  } else if (step === 5) {
    page = <SilencePage onBack={goHome} auth={auth} onSignIn={openAuth} />;
  } else if (step === 8) {
    page = (
      <KeepOnTrackPage
        onBack={goBack}
        onHome={goHome}
        onContinue={(selection) => {
          if (selection === 'A daily habit') {
            setStep(9);
            return;
          }
          setStep(10);
        }}
      />
    );
  } else if (step === 9) {
    page = <DailyHabitPage key={auth.user?.id ?? 'guest'} userId={auth.user?.id} onBack={goBack} onHome={goHome} />;
  } else if (step === 10 || step === 11) {
    const kind = 'wellbeing';
    page = <PersonalReminderPage key={`${kind}:${auth.user?.id ?? 'guest'}`} kind={kind} userId={auth.user?.id} onBack={goBack} onHome={goHome} />;
  } else if (step === 14 && pinnedDiscoveryItem) {
    page = <PinnedActionDiscovery key={`${pinnedDiscoveryItem.id}:${auth.user?.id ?? 'guest'}`} item={pinnedDiscoveryItem} userId={auth.user?.id ?? null} onConversationChanged={conversationChanged} onBack={goBack} onHome={goHome} onChat={(message, discovery) => {
      setActiveConversation(null);
      setEntryContext({ activity: 'My petals', selection: pinnedDiscoveryItem.petal, discovery });
      setInitialThought(message);
      setConversationMode('core');
      setStep(4);
    }} />;
  } else if (step === 12) {
    page = <MeaningDiscovery onConversationChanged={conversationChanged} key={`${discoveryChoice}:${auth.user?.id ?? 'guest'}`} choice={discoveryChoice} userId={auth.user?.id} onBack={goBack} onHome={goHome} onChat={(message, discovery) => {
      setActiveConversation(null);
      setEntryContext({ activity: 'Move towards what matters', selection: discoveryChoice, discovery });
      setInitialThought(message);
      setConversationMode('core');
      setStep(4);
    }} />;
  } else if (step === 13) {
    page = <ManagingLifePage onHome={goHome} onBack={goBack} auth={auth} onSignIn={openAuth} onSelect={(choice) => {
      setActiveConversation(null);
      setEntryContext({ activity: 'Managing life', selection: choice });
      setInitialThought(choice);
      setConversationMode('core');
      setStep(4);
    }} />;
  } else if (step === 7) {
    page = (
      <MattersPage
        onConversationChanged={conversationChanged}
        onHome={goHome}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  } else {
    page = (
      <GroundingPage
        onHome={goHome}
        onSelect={(choice) => {
          setActiveConversation(null);
          setEntryContext(null);
          setEntryContext({ activity: 'Grounding', selection: choice });
          setInitialThought(choice);
          setConversationMode('core');
          setStep(4);
        }}
        auth={auth}
        onSignIn={openAuth}
      />
    );
  }

  return (
    <>
      <PetalPinProvider key={auth.user?.id ?? 'guest'} userId={auth.user?.id} onExplore={item => openPetalAction(item, { explorePinned: true })}>
      <FavouriteQuotesProvider key={auth.user?.id ?? 'guest'} userId={auth.user?.id}>
      <NavigationContext.Provider value={{ canGoBack: pageHistory.length > 1, goBack, openWeek: () => setStep(9) }}>
      <Suspense fallback={<main className="page"><section className="discovery-content"><p role="status">Finding a place to begin…</p></section></main>}>{page}</Suspense>
      <MainMenu onHome={goHome} onArchive={openArchive} auth={auth} onSignIn={openAuth} />
      {archiveOpen && <Archive key={auth.user?.id ?? 'guest'} userId={auth.user?.id} onClose={closeArchive} />}
      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal isOpen onClose={closeAuth} auth={auth} />
        </Suspense>
      )}
      </NavigationContext.Provider>
      </FavouriteQuotesProvider>
      </PetalPinProvider>
    </>
  );
};

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
