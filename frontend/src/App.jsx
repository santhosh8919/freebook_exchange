import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDownLeft, ArrowLeft, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, CircleUserRound,
  Clock3, Heart, LayoutDashboard, LogOut, MessageCircle, Plus, Search, Send, ShieldCheck,
  SlidersHorizontal, Sparkles, Trash2, Users, X, Moon, Sun
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
const communities = [
  { value: 'college', label: 'College community' },
  { value: 'outside', label: 'Outside community' }
];
const ADMIN_ENDPOINTS = { users: '/admin/users', books: '/admin/books', requests: '/admin/requests' };

async function request(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.message || 'Something went wrong. Please try again.');
  return data;
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = variant === 'primary'
    ? 'bg-forest text-white hover:bg-ink'
    : variant === 'soft'
      ? 'bg-moss text-forest hover:bg-[#d7e6da]'
      : variant === 'danger'
        ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
        : 'border border-[#dce5dd] bg-white text-ink hover:bg-cream';
  return <button className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`} {...props}>{children}</button>;
}

function Input({ label, className = '', ...props }) {
  return <label className={`block text-sm font-semibold text-ink ${className}`}>{label && <span className="mb-1.5 block">{label}</span>}<input className="w-full rounded-xl border border-[#dce5dd] bg-white px-3.5 py-3 text-sm font-normal outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/10" {...props} /></label>;
}

function Select({ label, children, className = '', ...props }) {
  return <label className={`block text-sm font-semibold text-ink ${className}`}>{label && <span className="mb-1.5 block">{label}</span>}<select className="w-full rounded-xl border border-[#dce5dd] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-forest" {...props}>{children}</select></label>;
}

function Modal({ title, onClose, children, wide = false }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`max-h-[92vh] w-full overflow-y-auto rounded-3xl bg-cream p-6 shadow-2xl ${wide ? 'max-w-2xl' : 'max-w-lg'}`} role="dialog" aria-modal="true">
      <header className="mb-5 flex items-center justify-between"><h2 className="display-font text-2xl font-semibold">{title}</h2><button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-moss"><X size={19} /></button></header>
      {children}
    </section>
  </div>;
}

function App() {
  const [auth, setAuth] = useState(null);
  const [page, setPage] = useState('home');
  const [authMode, setAuthMode] = useState('login');
  const [adminLogin, setAdminLogin] = useState(false);
  const [toast, setToast] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('freebook-theme') || 'light');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem('freebook-theme', theme);
  }, [theme]);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  function logout() {
    setAuth(null);
    setPage('home');
    notify('You have been signed out.');
  }

  const onLogin = (result) => {
    setAuth(result);
    setPage(result.user.role === 'admin' ? 'admin' : 'home');
    notify(`Welcome${result.user.name ? `, ${result.user.name.split(' ')[0]}` : ''}!`);
  };

  return <div className="min-h-screen bg-cream">
    <Navbar auth={auth} page={page} setPage={setPage} logout={logout} setAuthMode={setAuthMode} setAdminLogin={setAdminLogin} theme={theme} setTheme={setTheme} />
    <main>
      {page === 'auth' ? <AuthPage mode={authMode} admin={adminLogin} busy={authBusy} setBusy={setAuthBusy} onBack={() => { setPage('home'); setAdminLogin(false); }} onSubmit={onLogin} notify={notify} setMode={setAuthMode} setAdmin={setAdminLogin} /> :
        auth?.user.role === 'admin' ? <AdminArea auth={auth} notify={notify} /> :
          auth ? <MemberArea auth={auth} page={page} setPage={setPage} notify={notify} /> :
            <HomePage setPage={setPage} setAuthMode={setAuthMode} setAdminLogin={setAdminLogin} />}
    </main>
    {toast && <div className={`fixed bottom-5 right-5 z-[70] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${toast.type === 'error' ? 'bg-rose-700' : 'bg-forest'}`}><Check size={17} />{toast.message}</div>}
  </div>;
}

export default App;

function Navbar({ auth, page, setPage, logout, setAuthMode, setAdminLogin, theme, setTheme }) {
  const signIn = () => { setAuthMode('login'); setAdminLogin(false); setPage('auth'); };
  const themeButton = <button
    type="button"
    onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#dce5dd] text-forest hover:bg-moss"
    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
  >{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>;
  return <header className="sticky top-0 z-30 border-b border-[#e7ebe4] bg-cream/95 backdrop-blur">
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
      <button className="flex items-center gap-2.5" onClick={() => setPage(auth?.user.role === 'admin' ? 'admin' : 'home')}>
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest text-white"><BookOpen size={21} /></span>
        <span className="text-left"><span className="block text-[15px] font-bold tracking-tight">freebook<span className="text-forest">.</span></span><span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-[#779084]">exchange</span></span>
      </button>
      {auth ? auth.user.role === 'admin' ? <div className="flex items-center gap-2"><span className="hidden text-sm font-semibold sm:block">Admin workspace</span>{themeButton}<Button variant="outline" onClick={logout}><LogOut size={16} /> Sign out</Button></div> :
        <div className="flex items-center gap-1.5">
          {themeButton}
          <button onClick={() => setPage('home')} className={`hidden rounded-xl px-3 py-2 text-sm font-semibold sm:block ${page === 'home' ? 'bg-moss text-forest' : 'text-[#60776d] hover:bg-moss'}`}>Explore books</button>
          <button onClick={() => setPage('dashboard')} className={`hidden rounded-xl px-3 py-2 text-sm font-semibold sm:block ${page === 'dashboard' ? 'bg-moss text-forest' : 'text-[#60776d] hover:bg-moss'}`}>My dashboard</button>
          <button onClick={() => setPage('wishlist')} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${page === 'wishlist' ? 'bg-moss text-forest' : 'text-[#60776d] hover:bg-moss'}`}><Bookmark size={16} /><span className="hidden sm:inline">Wishlist</span></button>
          <button onClick={() => setPage('chat')} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${page === 'chat' ? 'bg-moss text-forest' : 'text-[#60776d] hover:bg-moss'}`}><MessageCircle size={17} /><span className="hidden sm:inline">Community chat</span></button>
          <span className="ml-2 hidden h-9 w-9 items-center justify-center rounded-full bg-[#e7ece2] text-sm font-bold text-forest md:flex">{auth.user.name?.slice(0, 1).toUpperCase()}</span>
          <Button variant="outline" className="ml-1 !px-3" onClick={logout}><LogOut size={16} /><span className="hidden sm:inline">Sign out</span></Button>
        </div> :
        <div className="flex items-center gap-2">{themeButton}<button className="px-3 py-2 text-sm font-semibold text-[#60776d] hover:text-forest" onClick={() => { setAdminLogin(true); setAuthMode('login'); setPage('auth'); }}>Admin</button><Button variant="outline" className="!px-3 sm:!px-4" onClick={signIn}>Sign in</Button><Button className="!px-3 sm:!px-4" onClick={() => { setAuthMode('register'); setAdminLogin(false); setPage('auth'); }}>Join free <ArrowRight size={15} /></Button></div>}
    </nav>
  </header>;
}

function HomePage({ setPage, setAuthMode, setAdminLogin }) {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const categories = useMemo(() => [...new Set(books.map((book) => book.category))].sort(), [books]);
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      if (location) params.set('location', location);
      setBooks(await request(`/books?${params.toString()}`));
      setError('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [search, category, location]);
  useEffect(() => { const id = window.setTimeout(load, 180); return () => window.clearTimeout(id); }, [load]);
  const join = () => { setAdminLogin(false); setAuthMode('register'); setPage('auth'); };
  return <div>
    <section className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-12 pt-10 md:grid-cols-[1.05fr_.95fr] md:pb-20 md:pt-16 lg:px-8">
      <div className="max-w-2xl">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#dfe9df] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[.12em] text-forest"><Sparkles size={14} /> A little free library, everywhere</span>
        <h1 className="display-font text-5xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-6xl lg:text-[68px]">Good books deserve <span className="text-forest">another chapter.</span></h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-[#687b71] sm:text-lg">Pass along the books you love. Find your next favorite. All for free, right here in your community.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Button className="px-5 py-3" onClick={() => document.getElementById('book-shelf')?.scrollIntoView({ behavior: 'smooth' })}>Find a book <ArrowRight size={17} /></Button><Button variant="outline" className="px-5 py-3" onClick={join}><Plus size={17} /> Share a book</Button></div>
        <div className="mt-9 flex items-center gap-5 text-xs font-semibold text-[#71847a]"><span className="flex items-center gap-1.5"><Check size={15} className="text-forest" /> Always free</span><span className="flex items-center gap-1.5"><Users size={15} className="text-forest" /> Local community</span></div>
      </div>
      <div className="relative mx-auto w-full max-w-lg">
        <div className="absolute -left-7 top-8 h-36 w-36 rounded-full bg-[#e7eee1]" />
        <div className="absolute -bottom-4 right-1 h-32 w-32 rounded-full bg-[#f4e4d8]" />
        <div className="relative rounded-[2rem] bg-[#e9efe6] p-5 sm:p-7">
          <div className="rounded-[1.5rem] bg-[#f8f5ed] p-5 shadow-soft sm:p-7">
            <div className="mb-5 flex items-center justify-between"><span className="text-sm font-bold">A shelf with stories</span><span className="flex items-center gap-1 text-xs font-semibold text-forest"><span className="h-2 w-2 rounded-full bg-[#7ca682]" /> All yours to discover</span></div>
            <div className="grid grid-cols-3 items-end gap-3">
              {[['bg-[#b7c6a3]', '−rotate-3', 'Moby Dick'], ['bg-[#e2a985]', 'rotate-2', 'The Alchemist'], ['bg-[#788f75]', '-rotate-1', 'Little Women']].map(([color, rotation, title], i) => <div key={title} className={`${color} ${rotation} flex h-48 flex-col justify-between rounded-xl p-3 text-white shadow-md sm:h-60 sm:p-4`}><span className="text-[9px] font-bold uppercase tracking-[.17em] opacity-75">Free to a good home</span><span><BookOpen size={17} className="mb-3 opacity-80" /><span className="block text-sm font-bold leading-tight sm:text-base">{title}</span><span className="mt-1 block text-[10px] opacity-80">By a fellow reader</span></span></div>)}
            </div>
            <p className="mt-5 text-center text-xs text-[#829087]">A small exchange can start a big story.</p>
          </div>
        </div>
      </div>
    </section>
    <section id="book-shelf" className="border-t border-[#e7ebe4] bg-white/65 py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-forest">The community shelf</span><h2 className="display-font mt-2 text-3xl font-semibold sm:text-4xl">Find something to read</h2></div><span className="text-sm text-[#788980]">{books.length} books available</span></div>
        <div className="mb-7 grid gap-3 rounded-2xl border border-[#e7ebe4] bg-white p-3 sm:grid-cols-[1fr_180px_180px] sm:p-4">
          <label className="relative"><Search size={17} className="absolute left-3 top-3.5 text-[#809086]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title or author..." className="w-full rounded-xl border border-[#e3e9e1] py-3 pl-10 pr-3 text-sm outline-none focus:border-forest" /></label>
          <select className="rounded-xl border border-[#e3e9e1] bg-white px-3 py-3 text-sm outline-none focus:border-forest" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select>
          <label className="relative"><SlidersHorizontal size={16} className="absolute left-3 top-3.5 text-[#809086]" /><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Filter by location" className="w-full rounded-xl border border-[#e3e9e1] py-3 pl-9 pr-3 text-sm outline-none focus:border-forest" /></label>
        </div>
        {error && <ErrorPanel message={error} />}
        {busy ? <Loading /> : books.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{books.map((book) => <BookCard key={book._id} book={book} onRequest={join} />)}</div> : !error && <Empty title="No books on this shelf yet" detail="Try another search or be the first to share a book with your community." action={<Button onClick={join}><Plus size={16} /> Share a book</Button>} />}
      </div>
    </section>
    <footer className="bg-ink px-5 py-10 text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5"><div className="flex items-center gap-2"><BookOpen size={19} /><span className="font-bold">freebook.exchange</span></div><p className="text-sm text-white/65">Pass it on. Keep the story going.</p><button className="text-xs text-white/60 hover:text-white" onClick={() => { setAdminLogin(true); setAuthMode('login'); setPage('auth'); }}>Administrator access</button></div></footer>
  </div>;
}

function BookCard({ book, onRequest, ownerActions }) {
  return <article className="overflow-hidden rounded-2xl border border-[#e7ebe4] bg-white shadow-[0_4px_18px_rgba(27,59,47,.035)] transition hover:-translate-y-0.5 hover:shadow-soft">
    <div className="relative h-44 bg-[#e9efe6]">{book.imageUrl ? <img src={book.imageUrl} alt={book.title} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : <div className="flex h-full items-center justify-center"><BookOpen size={46} strokeWidth={1.3} className="text-forest/50" /></div>}<span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">Free</span><span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-[#61756b]">{book.condition}</span></div>
    <div className="p-4"><p className="text-[10px] font-bold uppercase tracking-[.12em] text-forest">{book.category}</p><h3 className="display-font mt-1 line-clamp-1 text-xl font-semibold">{book.title}</h3><p className="mt-1 text-xs text-[#74857c]">by {book.author}</p><p className="mt-3 line-clamp-2 min-h-9 text-xs leading-5 text-[#77877e]">{book.description || 'A good read looking for its next home.'}</p>
      <div className="mt-4 flex items-center justify-between border-t border-[#eef1eb] pt-3"><span className="max-w-[60%] truncate text-xs font-medium text-[#697b72]">{book.location} · {book.ownerType === 'college' ? 'College' : 'Community'}</span>{ownerActions ? ownerActions(book) : <Button className="!px-3 !py-2 !text-xs" onClick={() => onRequest(book)}><Heart size={14} /> Ask for it</Button>}</div>
    </div>
  </article>;
}

function AuthPage({ mode, admin, onBack, onSubmit, notify, setMode, setAdmin, busy, setBusy }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'college', collegeName: '', location: '' });
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await request(admin || mode === 'login' ? '/auth/login' : '/auth/register', null, {
        method: 'POST', body: admin || mode === 'login' ? { email: form.email, password: form.password, admin } : form
      });
      onSubmit(result);
    } catch (err) { setError(err.message); notify(err.message, 'error'); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto grid min-h-[calc(100vh-73px)] max-w-6xl items-center gap-10 px-5 py-12 md:grid-cols-2 lg:px-8">
    <div className="hidden md:block"><span className="inline-flex items-center gap-2 rounded-full bg-moss px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-forest"><BookOpen size={14} /> Readers welcome</span><h1 className="display-font mt-5 text-5xl font-semibold leading-tight">{admin ? 'A thoughtful place to keep things in order.' : mode === 'register' ? 'Your next great read is just around the corner.' : 'Welcome back to the bookshelf.'}</h1><p className="mt-4 max-w-md leading-7 text-[#718278]">Books are better when they are shared. Find your community, pass along a favorite, and keep good stories moving.</p><button onClick={onBack} className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-forest"><ArrowLeft size={16} /> Back to the books</button></div>
    <div className="mx-auto w-full max-w-md rounded-3xl border border-[#e6ebe4] bg-white p-6 shadow-soft sm:p-8">
      <button onClick={onBack} className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#72857a] md:hidden"><ArrowLeft size={15} /> Back</button>
      <div className="mb-6"><h2 className="display-font text-3xl font-semibold">{admin ? 'Admin sign in' : mode === 'register' ? 'Join the exchange' : 'Sign in'}</h2><p className="mt-1.5 text-sm text-[#788980]">{admin ? 'Sign in to manage the community.' : mode === 'register' ? 'Make an account and share a story.' : 'Good to see you again.'}</p></div>
      {error && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <form className="space-y-4" onSubmit={submit}>
        {mode === 'register' && !admin && <>
          <Input label="Your name" value={form.name} onChange={update('name')} autoComplete="name" required />
          <Select label="I'm joining as" value={form.role} onChange={update('role')}><option value="college">College user</option><option value="outside">Outside user</option></Select>
          {form.role === 'college' && <Input label="College name" value={form.collegeName} onChange={update('collegeName')} required />}
          <Input label="Your location" value={form.location} onChange={update('location')} placeholder="City or neighborhood" required />
        </>}
        <Input label="Email address" type="email" value={form.email} onChange={update('email')} autoComplete="email" required />
        <Input label="Password" type="password" value={form.password} onChange={update('password')} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} required />
        {admin && <p className="rounded-xl bg-[#f3f6f0] px-3 py-2 text-xs leading-5 text-[#687b71]">Admin accounts are provisioned securely by the application owner. Public admin registration is disabled.</p>}
        <Button type="submit" disabled={busy} className="w-full py-3">{busy ? 'Please wait...' : admin ? 'Sign in to admin' : mode === 'register' ? 'Create my account' : 'Sign in'} <ArrowRight size={16} /></Button>
      </form>
      {!admin && <div className="mt-5 text-center text-sm text-[#76867d]">{mode === 'register' ? 'Already part of the exchange?' : 'New around here?'} <button onClick={() => setMode(mode === 'register' ? 'login' : 'register')} className="font-bold text-forest hover:underline">{mode === 'register' ? 'Sign in' : 'Create an account'}</button></div>}
      {admin && <button onClick={() => setAdmin(false)} className="mt-5 w-full text-center text-sm font-semibold text-[#73847b] hover:text-forest">Back to member sign in</button>}
    </div>
  </section>;
}

function MemberArea({ auth, page, setPage, notify }) {
  return page === 'chat' ? <ChatPage auth={auth} notify={notify} /> : page === 'dashboard' ? <UserDashboard auth={auth} notify={notify} setPage={setPage} /> : page === 'wishlist' ? <WishlistPage auth={auth} notify={notify} /> : <MemberBooks auth={auth} notify={notify} />;
}

function WishlistPage({ auth, notify }) {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try { setItems(await request('/wishlist', auth.token)); }
    catch (err) { notify(err.message, 'error'); }
    finally { setLoading(false); }
  }, [auth.token, notify]);
  useEffect(() => { load(); }, [load]);

  async function addItem(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await request('/wishlist', auth.token, { method: 'POST', body: { title, category } });
      setTitle('');
      setCategory('');
      notify('Wishlist alert added.');
      await load();
    } catch (err) { notify(err.message, 'error'); }
    finally { setSaving(false); }
  }

  async function removeItem(item) {
    try {
      await request(`/wishlist/${item._id}`, auth.token, { method: 'DELETE' });
      setItems((current) => current.filter((entry) => entry._id !== item._id));
      notify('Wishlist alert removed.');
    } catch (err) { notify(err.message, 'error'); }
  }

  async function ask(book) {
    const message = window.prompt(`Add a note to ${book.ownerName || book.owner?.name || 'the book owner'} (optional):`, '');
    if (message === null) return;
    try {
      await request('/requests', auth.token, { method: 'POST', body: { bookId: book._id, message } });
      notify('Your request has been sent.');
    } catch (err) { notify(err.message, 'error'); }
  }

  return <section className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
    <div className="mb-7"><span className="text-xs font-bold uppercase tracking-[.15em] text-forest">Save a search</span><h1 className="display-font mt-2 text-4xl font-semibold">Wishlist & alerts</h1><p className="mt-2 text-sm text-[#74847b]">Add a title to watch. Available matching books show up here automatically.</p></div>
    <form onSubmit={addItem} className="mb-8 grid gap-3 rounded-2xl border border-[#e7ebe4] bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Input label="Book title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} placeholder="e.g. The Hobbit" required />
      <Input label="Category (optional)" value={category} onChange={(event) => setCategory(event.target.value)} maxLength={80} placeholder="e.g. Fantasy" />
      <Button type="submit" disabled={saving} className="h-[46px]"><Bookmark size={16} /> {saving ? 'Saving...' : 'Watch this book'}</Button>
    </form>
    {loading ? <Loading /> : items.length ? <div className="space-y-6">{items.map((item) => <section key={item._id} className="rounded-2xl border border-[#e7ebe4] bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="display-font text-2xl font-semibold">{item.title}</h2><p className="mt-1 text-xs text-[#74847b]">{item.category || 'Any category'} · {item.matches.length} available {item.matches.length === 1 ? 'match' : 'matches'}</p></div>
        <button onClick={() => removeItem(item)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 size={14} /> Remove</button>
      </div>
      {item.matches.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{item.matches.map((book) => <BookCard key={book._id} book={book} onRequest={ask} />)}</div> : <p className="rounded-xl border border-dashed border-[#d9e3d9] bg-white p-5 text-sm text-[#839087]">No matching available books yet. We’ll show them here when listed.</p>}
    </section>)}</div> : <Empty title="Your wishlist is empty" detail="Save a title above and matching available books will appear here." />}
  </section>;
}

function MemberBooks({ auth, notify }) {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [modal, setModal] = useState(null);
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(true);
  const [form, setForm] = useState({});
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [bookRows, requestRows] = await Promise.all([
        request(`/books?available=false&search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}&location=${encodeURIComponent(location)}`, auth.token),
        request('/requests', auth.token)
      ]);
      setBooks(bookRows);
      setRequests(requestRows);
    } catch (err) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  }, [auth, category, location, notify, search]);
  useEffect(() => { const id = window.setTimeout(load, 150); return () => window.clearTimeout(id); }, [load]);
  function openBook(book = null) {
    setForm(book ? { ...book, imageUrl: book.imageUrl || '' } : { title: '', author: '', category: '', description: '', condition: 'Good', imageUrl: '', location: auth.user.location || '' });
    setModal({ type: 'book', book });
  }
  async function saveBook(event) {
    event.preventDefault();
    try {
      await request(modal.book ? `/books/${modal.book._id}` : '/books', auth.token, { method: modal.book ? 'PATCH' : 'POST', body: form });
      notify(modal.book ? 'Your book listing was updated.' : 'Your book is on the shelf!');
      setModal(null);
      load();
    } catch (err) { notify(err.message, 'error'); }
  }
  async function removeBook(book) {
    if (!window.confirm(`Delete “${book.title}” from your listings?`)) return;
    try { await request(`/books/${book._id}`, auth.token, { method: 'DELETE' }); notify('Book listing deleted.'); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function respond(exchange, status) {
    try { await request(`/requests/${exchange._id}`, auth.token, { method: 'PATCH', body: { status } }); notify(`Request ${status}.`); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function ask(book) {
    const message = window.prompt(`Add a note to ${book.ownerName || 'the book owner'} (optional):`, '');
    if (message === null) return;
    try { await request('/requests', auth.token, { method: 'POST', body: { bookId: book._id, message } }); notify('Your request has been sent.'); }
    catch (err) { notify(err.message, 'error'); }
  }
  const received = requests.filter((item) => String(item.owner?._id) === auth.user.id);
  const mine = books.filter((book) => String(book.owner?._id || book.owner) === auth.user.id);
  const discover = books.filter((book) => book.availability === 'available' && String(book.owner?._id || book.owner) !== auth.user.id);
  const categories = [...new Set(books.map((book) => book.category))].sort();
  return <section className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-forest">Your community shelf</span><h1 className="display-font mt-2 text-4xl font-semibold">Explore books</h1><p className="mt-2 text-sm text-[#74847b]">Find your next favorite or pass a good read along.</p></div><Button onClick={() => openBook()}><Plus size={17} /> Add a book</Button></div>
    <div className="mb-6 grid gap-3 rounded-2xl border border-[#e7ebe4] bg-white p-3 sm:grid-cols-[1fr_180px_180px] sm:p-4"><label className="relative"><Search size={17} className="absolute left-3.5 top-3.5 text-[#809086]" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-xl border border-[#dce5dd] py-3 pl-10 pr-4 text-sm outline-none focus:border-forest" placeholder="Search titles and authors..." /></label><select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[#dce5dd] bg-white px-3 py-3 text-sm outline-none focus:border-forest"><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select><label className="relative"><SlidersHorizontal size={16} className="absolute left-3 top-3.5 text-[#809086]" /><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Filter by location" className="w-full rounded-xl border border-[#dce5dd] py-3 pl-9 pr-3 text-sm outline-none focus:border-forest" /></label></div>
    {received.some((item) => item.status === 'pending') && <div className="mb-8 rounded-2xl border border-[#dce8d9] bg-[#f3f7f0] p-4"><div className="mb-3 flex items-center gap-2 font-semibold"><ArrowDownLeft size={17} className="text-forest" /> Requests for your books</div><div className="grid gap-3 sm:grid-cols-2">{received.filter((item) => item.status === 'pending').map((item) => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3"><div><p className="text-sm font-semibold">{item.requester?.name} wants <span className="text-forest">{item.book?.title}</span></p><p className="mt-1 text-xs text-[#788980]">{item.message || 'No note attached'}</p></div><div className="flex gap-2"><Button className="!px-3 !py-2 !text-xs" onClick={() => respond(item, 'approved')}><Check size={14} /> Accept</Button><Button variant="outline" className="!px-3 !py-2 !text-xs" onClick={() => respond(item, 'rejected')}>Decline</Button></div></div>)}</div></div>}
    {busy ? <Loading /> : <><h2 className="mb-4 text-lg font-bold">Available in your community <span className="ml-1 text-sm font-medium text-[#7c8c82]">({discover.length})</span></h2>{discover.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{discover.map((book) => <BookCard key={book._id} book={book} onRequest={ask} />)}</div> : <Empty title="No books to browse right now" detail="Try another search, or be the first to share a book with your community." action={<Button onClick={() => openBook()}><Plus size={16} /> Add a book</Button>} />}<div className="mt-10"><h2 className="mb-4 text-lg font-bold">Your listings <span className="ml-1 text-sm font-medium text-[#7c8c82]">({mine.length})</span></h2>{mine.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{mine.map((book) => <BookCard key={book._id} book={book} ownerActions={(item) => <div className="flex gap-1"><button title="Edit" className="rounded-lg p-2 text-forest hover:bg-moss" onClick={() => openBook(item)}><LayoutDashboard size={15} /></button><button title="Delete" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" onClick={() => removeBook(item)}><Trash2 size={15} /></button></div>} />)}</div> : <p className="rounded-xl border border-dashed border-[#d9e3d9] bg-white p-5 text-sm text-[#839087]">You haven't listed a book yet. <button className="font-bold text-forest" onClick={() => openBook()}>Add your first book</button></p>}</div></>}
    {!!requests.length && <div className="mt-12"><h2 className="mb-3 text-lg font-bold">Your requests</h2><div className="overflow-hidden rounded-2xl border border-[#e6ebe4] bg-white">{requests.map((item) => <div key={item._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1eb] px-4 py-3 last:border-0"><div><p className="text-sm font-semibold">{item.book?.title || 'Book'} <span className="font-normal text-[#74847b]">· {String(item.requester?._id) === auth.user.id ? `requested from ${item.owner?.name}` : `requested by ${item.requester?.name}`}</span></p><p className="mt-1 text-xs text-[#849188]">{new Date(item.createdAt).toLocaleDateString()}</p></div><StatusPill status={item.status} /></div>)}</div></div>}
    {modal?.type === 'book' && <Modal title={modal.book ? 'Edit your listing' : 'Add a book'} onClose={() => setModal(null)}><form className="grid gap-4 sm:grid-cols-2" onSubmit={saveBook}>
      <Input label="Book title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
      <Input label="Author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required />
      <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Fiction, Science..." required />
      <Select label="Condition" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}><option>New</option><option>Good</option><option>Used</option></Select>
      <Input label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
      <Input label="Cover image URL (optional)" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
      <label className="text-sm font-semibold sm:col-span-2">Description<textarea rows="3" maxLength="2000" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#dce5dd] bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-forest" /></label>
      <p className="text-xs text-[#75857b] sm:col-span-2">Every book on FreeBook Exchange is free—no payment required.</p>
      <Button type="submit" className="sm:col-span-2">{modal.book ? 'Save changes' : 'Add to the shelf'} <ArrowRight size={15} /></Button>
    </form></Modal>}
    {modal?.type === 'request' && <Modal title="Ask for this book" onClose={() => setModal(null)}><p className="mb-4 text-sm text-[#718278]">{modal.book.title} by {modal.book.author} is free from {modal.book.ownerName}.</p><Input label="A short note (optional)" value={form.message || ''} onChange={(e) => setForm({ ...form, message: e.target.value })} /><Button className="mt-4 w-full" onClick={async () => { try { await request('/requests', auth.token, { method: 'POST', body: { bookId: modal.book._id, message: form.message } }); notify('Your request has been sent.'); setModal(null); } catch (err) { notify(err.message, 'error'); } }}>Send request</Button></Modal>}
  </section>;
}

function UserDashboard({ auth, notify, setPage }) {
  const [books, setBooks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { Promise.all([request('/books?available=false', auth.token), request('/requests', auth.token)]).then(([allBooks, rows]) => { setBooks(allBooks); setRequests(rows); }).catch((err) => notify(err.message, 'error')).finally(() => setLoading(false)); }, [auth, notify]);
  if (loading) return <Loading />;
  const mine = books.filter((book) => String(book.owner?._id || book.owner) === auth.user.id);
  const stats = [['My books', mine.length, BookOpen], ['Available', mine.filter((book) => book.availability === 'available').length, Check], ['Received', requests.filter((row) => String(row.owner?._id) === auth.user.id).length, ArrowDownLeft], ['Sent', requests.filter((row) => String(row.requester?._id) === auth.user.id).length, Send]];
  return <section className="mx-auto max-w-7xl px-5 py-10 lg:px-8"><div className="mb-8"><span className="text-xs font-bold uppercase tracking-[.15em] text-forest">Your reading corner</span><h1 className="display-font mt-2 text-4xl font-semibold">Hello, {auth.user.name.split(' ')[0]}</h1><p className="mt-2 text-sm text-[#74847b]">Here's what's happening with your books.</p></div><div className="mb-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stats.map(([title, value, Icon]) => <div key={title} className="rounded-2xl border border-[#e6ebe4] bg-white p-5"><div className="flex items-center justify-between text-sm font-semibold text-[#73847a]">{title}<span className="rounded-xl bg-moss p-2 text-forest"><Icon size={17} /></span></div><p className="display-font mt-4 text-4xl font-semibold">{value}</p></div>)}</div><div className="flex flex-wrap gap-3"><Button onClick={() => setPage('home')}>Browse books <ArrowRight size={16} /></Button><Button variant="outline" onClick={() => setPage('chat')}><MessageCircle size={16} /> Open community chat</Button></div><div className="mt-10 rounded-2xl border border-[#e3e9e1] bg-[#f2f6ef] p-5"><h2 className="font-bold">Your community</h2><p className="mt-1 text-sm text-[#74847b]">You're in the {auth.user.role === 'college' ? 'College' : 'Outside'} community{auth.user.collegeName ? ` · ${auth.user.collegeName}` : ''}. Chat is available only with other members of this community.</p></div></section>;
}

function ChatPage({ auth, notify }) {
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [showPeople, setShowPeople] = useState(false);
  const [loading, setLoading] = useState(true);
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const loadConversations = useCallback(async () => {
    try { setConversations(await request('/conversations', auth.token)); }
    catch (err) { notify(err.message, 'error'); }
    finally { setLoading(false); }
  }, [auth.token, notify]);
  const loadUsers = useCallback(async () => {
    try { setUsers(await request(`/users?search=${encodeURIComponent(search)}`, auth.token)); }
    catch (err) { notify(err.message, 'error'); }
  }, [auth.token, notify, search]);
  useEffect(() => { loadConversations(); }, [loadConversations]);
  useEffect(() => { if (showPeople) loadUsers(); }, [showPeople, loadUsers]);
  useEffect(() => {
    const socket = io(SOCKET_URL, { auth: { token: auth.token } });
    socketRef.current = socket;
    socket.on('new-message', (incoming) => {
      if (String(incoming.conversationId) === String(selected?._id)) {
        setMessages((current) => current.some((item) => item._id === incoming._id) ? current : [...current, incoming]);
      }
      loadConversations();
    });
    socket.on('message-deleted', ({ messageId }) => setMessages((current) => current.filter((item) => item._id !== messageId)));
    socket.on('conversation-deleted', ({ conversationId }) => {
      if (String(selected?._id) === String(conversationId)) { setSelected(null); setMessages([]); }
      loadConversations();
    });
    socket.on('presence', ({ userId, online }) => setConversations((current) => current.map((item) => String(item.other?._id) === String(userId) ? { ...item, online } : item)));
    socket.on('connect_error', (err) => notify(err.message, 'error'));
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [auth.token, loadConversations, notify, selected?._id]);
  useEffect(() => {
    if (!selected) return undefined;
    socketRef.current?.emit('join-conversation', selected._id);
    request(`/conversations/${selected._id}/messages`, auth.token).then(setMessages).then(loadConversations).catch((err) => notify(err.message, 'error'));
    return () => socketRef.current?.emit('leave-conversation', selected._id);
  }, [selected, auth.token, loadConversations, notify]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  async function startConversation(person) {
    try {
      const conversation = await request('/conversations', auth.token, { method: 'POST', body: { participantId: person._id } });
      const full = await request('/conversations', auth.token);
      setConversations(full);
      setSelected(full.find((item) => item._id === conversation._id) || { ...conversation, other: person, unreadCount: 0 });
      setShowPeople(false);
    } catch (err) { notify(err.message, 'error'); }
  }
  async function send(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !selected) return;
    setMessage('');
    try {
      const sent = await request(`/conversations/${selected._id}/messages`, auth.token, { method: 'POST', body: { message: text } });
      setMessages((current) => current.some((item) => item._id === sent._id) ? current : [...current, sent]);
      loadConversations();
    } catch (err) { setMessage(text); notify(err.message, 'error'); }
  }
  async function deleteMessage(item) {
    if (!window.confirm('Delete this message?')) return;
    try { await request(`/messages/${item._id}`, auth.token, { method: 'DELETE' }); setMessages((current) => current.filter((messageRow) => messageRow._id !== item._id)); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function deleteConversation(conversation) {
    if (!window.confirm(`Delete your conversation with ${conversation.other?.name}? This cannot be undone.`)) return;
    try { await request(`/conversations/${conversation._id}`, auth.token, { method: 'DELETE' }); setSelected(null); setMessages([]); loadConversations(); notify('Conversation deleted.'); }
    catch (err) { notify(err.message, 'error'); }
  }
  const community = auth.user.role === 'college' ? 'College' : 'Outside';
  return <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8"><div className="mb-5 flex items-end justify-between gap-3"><div><span className="text-xs font-bold uppercase tracking-[.15em] text-forest">{community} community</span><h1 className="display-font mt-1 text-3xl font-semibold">Bookish conversations</h1></div><Button onClick={() => setShowPeople((shown) => !shown)}><Plus size={16} /> Find readers</Button></div>
    <div className="grid h-[min(72vh,720px)] min-h-[500px] overflow-hidden rounded-3xl border border-[#e4eae2] bg-white shadow-soft md:grid-cols-[320px_1fr]">
      <aside className={`flex min-h-0 flex-col border-r border-[#edf0eb] ${selected ? 'hidden md:flex' : 'flex'}`}><div className="border-b border-[#edf0eb] px-4 py-4"><div className="flex items-center justify-between"><div><h2 className="font-bold">Your chats</h2><p className="mt-0.5 text-xs text-[#839087]">Only {community.toLowerCase()} members</p></div><MessageCircle className="text-forest" size={18} /></div></div><div className="scrollbar-thin flex-1 overflow-y-auto">{loading ? <Loading /> : conversations.length ? conversations.map((item) => <button key={item._id} onClick={() => setSelected(item)} className={`flex w-full items-center gap-3 border-b border-[#f0f2ee] px-4 py-3.5 text-left hover:bg-[#f7f9f5] ${selected?._id === item._id ? 'bg-[#f0f5ef]' : ''}`}><Avatar name={item.other?.name} online={item.online} /><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{item.other?.name}</span>{item.unreadCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-forest px-1 text-[10px] font-bold text-white">{item.unreadCount}</span>}</span><span className="mt-1 block truncate text-xs text-[#839087]">{item.lastMessage?.message || 'Say hello to start chatting'}</span></span></button>) : <div className="px-5 py-12 text-center"><MessageCircle className="mx-auto text-[#93a49a]" size={30} /><p className="mt-3 text-sm font-semibold">No conversations yet</p><p className="mt-1 text-xs text-[#849188]">Find a reader to start one.</p><button className="mt-4 text-xs font-bold text-forest" onClick={() => setShowPeople(true)}>Browse members</button></div>}</div></aside>
      <div className={`flex min-h-0 flex-col ${selected ? 'flex' : 'hidden md:flex'}`}>
        {selected ? <><header className="flex items-center justify-between border-b border-[#edf0eb] px-4 py-3.5 sm:px-5"><div className="flex items-center gap-3"><button className="rounded-lg p-1.5 hover:bg-moss md:hidden" onClick={() => setSelected(null)}><ArrowLeft size={18} /></button><Avatar name={selected.other?.name} online={selected.online} /><div><h2 className="text-sm font-bold">{selected.other?.name}</h2><p className="text-[11px] text-[#829087]">{selected.online ? 'Online now' : selected.other?.location || 'Community member'}</p></div></div><Button variant="danger" className="!px-3 !py-2 !text-xs" onClick={() => deleteConversation(selected)}><Trash2 size={14} /><span className="hidden sm:inline">Delete chat</span></Button></header>
          <div className="scrollbar-thin flex-1 overflow-y-auto bg-[#f9faf7] px-4 py-5 sm:px-7">{messages.length ? messages.map((item) => <MessageBubble key={item._id} item={item} mine={String(item.senderId?._id || item.senderId) === auth.user.id} onDelete={() => deleteMessage(item)} />) : <div className="flex h-full flex-col items-center justify-center text-center"><span className="rounded-2xl bg-white p-4 text-forest shadow-sm"><BookOpen size={24} /></span><p className="mt-4 font-semibold">A new conversation</p><p className="mt-1 text-sm text-[#849188]">Send a hello and talk books.</p></div>}<div ref={bottomRef} /></div>
          <form onSubmit={send} className="flex items-center gap-2 border-t border-[#edf0eb] bg-white p-3 sm:p-4"><input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} placeholder="Write a message..." className="min-w-0 flex-1 rounded-xl bg-[#f4f6f2] px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-forest/15" /><Button type="submit" disabled={!message.trim()} className="!px-3 sm:!px-4"><Send size={16} /><span className="hidden sm:inline">Send</span></Button></form>
        </> : <div className="flex flex-1 flex-col items-center justify-center bg-[#fafbf8] p-8 text-center"><span className="rounded-3xl bg-moss p-5 text-forest"><MessageCircle size={30} /></span><h2 className="display-font mt-5 text-2xl font-semibold">The next good story starts here.</h2><p className="mt-2 max-w-sm text-sm leading-6 text-[#7b8a81]">Chat with readers in your {community.toLowerCase()} community. Share book recommendations, arrange an exchange, or just say hello.</p><Button className="mt-5" onClick={() => setShowPeople(true)}><Plus size={16} /> Find a reader</Button></div>}
      </div>
    </div>
    {showPeople && <Modal title="Find your community" onClose={() => setShowPeople(false)} wide><p className="mb-4 text-sm text-[#74847b]">Browse {community.toLowerCase()} readers. Community boundaries are protected automatically.</p><label className="relative block"><Search size={17} className="absolute left-3.5 top-3.5 text-[#809086]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search names..." className="w-full rounded-xl border border-[#dce5dd] py-3 pl-10 pr-4 text-sm outline-none focus:border-forest" /></label><div className="mt-3 max-h-[50vh] overflow-y-auto">{users.length ? users.map((person) => <button key={person._id} onClick={() => startConversation(person)} className="flex w-full items-center gap-3 border-b border-[#edf0eb] p-3 text-left hover:bg-[#f5f8f2]"><Avatar name={person.name} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{person.name}</span><span className="text-xs text-[#839087]">{person.collegeName || person.location || 'Community reader'}</span></span><span className="flex items-center gap-1 text-xs font-bold text-forest">Chat <ArrowRight size={14} /></span></button>) : <p className="py-8 text-center text-sm text-[#788980]">No readers found. Try another name.</p>}</div></Modal>}
  </section>;
}

function MessageBubble({ item, mine, onDelete }) {
  const sender = item.senderId?.name || (mine ? 'You' : 'Reader');
  return <div className={`group mb-3 flex ${mine ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[72%] ${mine ? 'rounded-br-md bg-forest text-white' : 'rounded-bl-md border border-[#e6ebe4] bg-white text-ink'}`}><p className={`mb-1 text-[10px] font-bold ${mine ? 'text-white/65' : 'text-forest'}`}>{sender}</p><p className="whitespace-pre-wrap break-words text-sm leading-5">{item.message}</p><div className={`mt-1.5 flex items-center justify-between gap-4 text-[10px] ${mine ? 'text-white/60' : 'text-[#87948c]'}`}><span>{new Date(item.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>{mine && <button onClick={onDelete} className="opacity-70 hover:opacity-100">Delete</button>}</div></div></div>;
}

function Avatar({ name = '?', online = false }) {
  return <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e4ece1] text-sm font-bold text-forest">{name.slice(0, 1).toUpperCase()}{online && <i className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#68a777]" />}</span>;
}

function AdminArea({ auth, notify }) {
  const [section, setSection] = useState('overview');
  const links = [['overview', 'Overview', LayoutDashboard], ['users', 'Users', Users], ['books', 'Books', BookOpen], ['requests', 'Requests', ArrowDownLeft], ['chats', 'Chat management', MessageCircle]];
  return <div className="min-h-[calc(100vh-73px)] md:flex"><aside className="border-b border-[#e5eae2] bg-white md:w-64 md:border-b-0 md:border-r"><div className="px-5 py-5"><p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#849188]">Workspace</p><p className="mt-1 font-bold">Community admin</p></div><nav className="scrollbar-thin flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3">{links.map(([id, label, Icon]) => <button key={id} onClick={() => setSection(id)} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold md:w-full ${section === id ? 'bg-moss text-forest' : 'text-[#6f8177] hover:bg-[#f3f6f1]'}`}><Icon size={17} />{label}</button>)}</nav></aside><main className="min-w-0 flex-1 bg-[#fafbf8] p-5 sm:p-8"><div className="mx-auto max-w-6xl">{section === 'overview' ? <AdminOverview auth={auth} /> : section === 'chats' ? <AdminChats auth={auth} notify={notify} /> : <AdminTable key={section} section={section} auth={auth} notify={notify} />}</div></main></div>;
}

function AdminOverview({ auth }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/admin/stats', auth.token).then(setStats).catch((err) => setError(err.message)); }, [auth.token]);
  const cards = stats ? [['All users', stats.totalUsers, Users], ['College readers', stats.collegeUsers, CircleUserRound], ['Outside readers', stats.outsideUsers, Users], ['Books listed', stats.totalBooks, BookOpen], ['Available', stats.availableBooks, Check], ['Exchange requests', stats.totalRequests, ArrowDownLeft]] : [];
  return <><p className="text-xs font-bold uppercase tracking-[.15em] text-forest">Community overview</p><h1 className="display-font mt-2 text-4xl font-semibold">Welcome back</h1><p className="mt-2 text-sm text-[#74847b]">A quick look at your FreeBook Exchange community.</p>{error ? <ErrorPanel message={error} /> : !stats ? <Loading /> : <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(([label, count, Icon]) => <div key={label} className="rounded-2xl border border-[#e5eae2] bg-white p-5"><div className="flex items-center justify-between text-sm font-semibold text-[#74847b]">{label}<span className="rounded-xl bg-moss p-2 text-forest"><Icon size={17} /></span></div><p className="display-font mt-4 text-4xl font-semibold">{count}</p></div>)}</div>}<div className="mt-8 rounded-2xl bg-ink p-6 text-white"><div className="flex items-center gap-3"><ShieldCheck size={21} className="text-[#a8cbb0]" /><h2 className="font-bold">Community care</h2></div><p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">All books are shared for free. College and Outside community chats are kept separate, and admin chat access is read-only with moderation actions recorded.</p></div></>;
}

function AdminTable({ section, auth, notify }) {
  const [rows, setRows] = useState([]);
  const [members, setMembers] = useState([]);
  const [busy, setBusy] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const labels = { users: 'Members', books: 'Book listings', requests: 'Exchange requests' };
  const endpoint = ADMIN_ENDPOINTS[section];
  const load = useCallback(() => { setBusy(true); request(endpoint, auth.token).then(setRows).catch((err) => notify(err.message, 'error')).finally(() => setBusy(false)); }, [auth.token, endpoint, notify]);
  useEffect(() => { load(); }, [load]);
  function edit(row = null) {
    if (section === 'users') setForm(row ? { ...row, password: '' } : { name: '', email: '', password: '', role: 'outside', location: '', collegeName: '' });
    if (section === 'books') {
      setForm(row ? { ...row, owner: row.owner?._id || row.owner } : { title: '', author: '', category: '', description: '', condition: 'Good', imageUrl: '', location: '', owner: '' });
      if (!row) request('/admin/users', auth.token).then(setMembers).catch((err) => notify(err.message, 'error'));
    }
    setModal(row ? { row } : { create: true });
  }
  async function save(event) {
    event.preventDefault();
    try {
      const editing = Boolean(modal.row);
      const path = section === 'users' ? ADMIN_ENDPOINTS.users : '/books';
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      await request(editing ? `${path}/${modal.row._id}` : path, auth.token, { method: editing ? 'PATCH' : 'POST', body: payload });
      notify(`${section === 'users' ? 'User' : 'Book'} ${editing ? 'updated' : 'created'}.`);
      setModal(null); load();
    } catch (err) { notify(err.message, 'error'); }
  }
  async function remove(row) {
    const title = section === 'users' ? row.name : section === 'books' ? row.title : `${row.book?.title || 'this request'} request`;
    if (!window.confirm(`Delete ${title}? This action cannot be undone.`)) return;
    try { await request(`${section === 'books' ? '/books' : ADMIN_ENDPOINTS[section]}/${row._id}`, auth.token, { method: 'DELETE' }); notify('Record deleted.'); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function updateStatus(row, status) {
    try { await request(`/admin/requests/${row._id}`, auth.token, { method: 'PATCH', body: { status } }); notify(`Request ${status}.`); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function availability(row) {
    try { await request(`/books/${row._id}`, auth.token, { method: 'PATCH', body: { availability: row.availability === 'available' ? 'unavailable' : 'available' } }); notify('Availability updated.'); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  return <><p className="text-xs font-bold uppercase tracking-[.15em] text-forest">Manage community</p><div className="mt-2 flex flex-wrap items-center justify-between gap-3"><h1 className="display-font text-4xl font-semibold">{labels[section]}</h1>{section !== 'requests' && <Button onClick={() => edit()}><Plus size={16} /> Add {section === 'users' ? 'user' : 'book'}</Button>}</div><div className="mt-6 overflow-hidden rounded-2xl border border-[#e5eae2] bg-white">{busy ? <Loading /> : !rows.length ? <Empty title={`No ${labels[section].toLowerCase()} yet`} detail="Records will appear here as the community grows." /> : <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-[#f5f7f3] text-[11px] uppercase tracking-wider text-[#788980]"><tr>{(section === 'users' ? ['Name', 'Email', 'Type', 'Location', 'Actions'] : section === 'books' ? ['Book', 'Owner', 'Category', 'Availability', 'Actions'] : ['Book', 'Requested by', 'Owner', 'Status', 'Actions']).map((name) => <th key={name} className="px-4 py-3 font-bold">{name}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row._id} className="border-t border-[#eef1eb]"><td className="px-4 py-3 font-semibold">{section === 'users' ? row.name : section === 'books' ? <>{row.title}<span className="block text-xs font-normal text-[#849188]">{row.author}</span></> : row.book?.title || 'Deleted book'}</td>{section === 'users' ? <><td className="px-4 py-3 text-[#718278]">{row.email}</td><td className="px-4 py-3 capitalize">{row.role}</td><td className="px-4 py-3">{row.location}</td></> : section === 'books' ? <><td className="px-4 py-3">{row.owner?.name || row.ownerName}</td><td className="px-4 py-3">{row.category}</td><td className="px-4 py-3"><button className="text-xs font-semibold capitalize text-forest" onClick={() => availability(row)}>{row.availability} ↻</button></td></> : <><td className="px-4 py-3">{row.requester?.name}</td><td className="px-4 py-3">{row.owner?.name}</td><td className="px-4 py-3"><StatusPill status={row.status} /></td></>}<td className="px-4 py-3"><div className="flex gap-1">{section === 'requests' && row.status === 'pending' && <><button className="rounded-lg p-2 text-forest hover:bg-moss" title="Approve" onClick={() => updateStatus(row, 'approved')}><Check size={16} /></button><button className="rounded-lg p-2 text-amber-700 hover:bg-amber-50" title="Reject" onClick={() => updateStatus(row, 'rejected')}><X size={16} /></button></>}{section !== 'requests' && <button className="rounded-lg px-2 py-1 text-xs font-semibold text-forest hover:bg-moss" onClick={() => edit(row)}>Edit</button>}<button className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete" onClick={() => remove(row)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div>}</div>
    {modal && <Modal title={`${modal.row ? 'Edit' : 'Add'} ${section === 'users' ? 'user' : 'book'}`} onClose={() => setModal(null)} wide><form className="grid gap-4 sm:grid-cols-2" onSubmit={save}>{section === 'users' ? <>
      <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /><Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      <Input label={modal.row ? 'New password (leave blank to keep)' : 'Password (min 8 characters)'} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!modal.row} minLength={8} />
      <Select label="Account type" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="college">College</option><option value="outside">Outside</option></Select>
      <Input label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />{form.role === 'college' && <Input label="College name" value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} required />}
    </> : <><Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /><Input label="Author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required /><Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required /><Select label="Condition" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}><option>New</option><option>Good</option><option>Used</option></Select><Input label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required /><Input label="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />{!modal.row && <Select label="Book owner" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} required><option value="">Choose a member</option>{members.map((member) => <option key={member._id} value={member._id}>{member.name} ({member.role})</option>)}</Select>}<label className="text-sm font-semibold">Description<textarea rows="2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#dce5dd] px-3 py-2 text-sm font-normal" /></label></>}<Button type="submit" className="sm:col-span-2">Save changes</Button></form></Modal>}
  </>;
}

function AdminChats({ auth, notify }) {
  const [rows, setRows] = useState([]);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(true);
  const load = useCallback(() => {
    setBusy(true);
    const query = new URLSearchParams();
    if (type) query.set('communityType', type);
    if (search) query.set('search', search);
    request(`/admin/conversations?${query}`, auth.token).then(setRows).catch((err) => notify(err.message, 'error')).finally(() => setBusy(false));
  }, [auth.token, notify, search, type]);
  useEffect(() => { const id = window.setTimeout(load, 180); return () => window.clearTimeout(id); }, [load]);
  useEffect(() => {
    if (selected) request(`/admin/conversations/${selected._id}/messages`, auth.token).then(setMessages).catch((err) => notify(err.message, 'error'));
    else setMessages([]);
  }, [selected, auth.token, notify]);
  async function deleteMessage(item) {
    if (!window.confirm('Remove this message? The moderation action will be logged.')) return;
    try { await request(`/admin/messages/${item._id}`, auth.token, { method: 'DELETE' }); setMessages((current) => current.filter((row) => row._id !== item._id)); notify('Message removed and action recorded.'); load(); }
    catch (err) { notify(err.message, 'error'); }
  }
  async function deleteConversation(conversation) {
    if (!window.confirm(`Delete this conversation and all messages? The moderation action will be logged.`)) return;
    try { await request(`/admin/conversations/${conversation._id}`, auth.token, { method: 'DELETE' }); setSelected(null); load(); notify('Conversation deleted and action recorded.'); }
    catch (err) { notify(err.message, 'error'); }
  }
  return <><p className="text-xs font-bold uppercase tracking-[.15em] text-forest">Read-only moderation</p><h1 className="display-font mt-2 text-4xl font-semibold">Chat management</h1><p className="mt-2 text-sm text-[#74847b]">Review community conversations. Admins cannot send messages; deletion actions are logged.</p>
    <div className="mt-6 grid gap-4 lg:grid-cols-[350px_1fr]"><section className="overflow-hidden rounded-2xl border border-[#e5eae2] bg-white"><div className="space-y-3 border-b border-[#edf0eb] p-3"><label className="relative block"><Search size={16} className="absolute left-3 top-3.5 text-[#839087]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search participants..." className="w-full rounded-xl border border-[#e3e9e1] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-forest" /></label><Select value={type} onChange={(e) => setType(e.target.value)}><option value="">All communities</option><option value="COLLEGE">College</option><option value="OUTSIDE">Outside</option></Select></div><div className="max-h-[560px] overflow-y-auto">{busy ? <Loading /> : rows.length ? rows.map((row) => <button key={row._id} onClick={() => setSelected(row)} className={`w-full border-b border-[#eef1eb] p-3 text-left hover:bg-[#f5f8f2] ${selected?._id === row._id ? 'bg-moss/70' : ''}`}><span className="flex items-center justify-between"><span className="text-sm font-semibold">{row.participants.map((person) => person.name).join(' · ')}</span><span className="rounded-full bg-[#f0f4ee] px-2 py-1 text-[9px] font-bold text-forest">{row.communityType}</span></span><span className="mt-1 block truncate text-xs text-[#849188]">{row.lastMessage?.message || 'No messages'}</span></button>) : <p className="p-7 text-center text-sm text-[#788980]">No conversations found.</p>}</div></section>
      <section className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-[#e5eae2] bg-white">{selected ? <><header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0eb] p-4"><div><p className="font-bold">{selected.participants.map((person) => person.name).join(' · ')}</p><p className="mt-1 text-xs text-[#839087]">{selected.communityType} · started {new Date(selected.createdAt).toLocaleString()}</p></div><Button variant="danger" className="!px-3 !py-2 !text-xs" onClick={() => deleteConversation(selected)}><Trash2 size={14} /> Delete conversation</Button></header><div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-[#fafbf8] p-4">{messages.length ? messages.map((item) => <div key={item._id} className="flex items-start justify-between gap-3 rounded-xl border border-[#e9eee7] bg-white p-3"><div className="min-w-0"><p className="text-xs font-bold text-forest">{item.senderId?.name} <span className="font-normal text-[#849188]">→ {item.receiverId?.name}</span></p><p className="mt-1 break-words text-sm">{item.message}</p><p className="mt-1 text-[10px] text-[#89968e]">{new Date(item.createdAt).toLocaleString()}</p></div><button onClick={() => deleteMessage(item)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete message"><Trash2 size={15} /></button></div>) : <p className="p-8 text-center text-sm text-[#849188]">This conversation has no messages.</p>}</div></> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><ShieldCheck size={32} className="text-forest" /><p className="mt-3 font-semibold">Conversation review</p><p className="mt-1 max-w-xs text-sm leading-6 text-[#849188]">Select a conversation to read messages and review sender, recipient, and timestamps.</p></div>}</section></div>
  </>;
}

function StatusPill({ status }) {
  const color = status === 'approved' ? 'bg-emerald-50 text-emerald-700' : status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${color}`}>{status}</span>;
}

function Loading() {
  return <div className="flex items-center justify-center py-12 text-sm text-[#7d8d83]"><span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-forest/20 border-t-forest" /> Loading...</div>;
}

function Empty({ title, detail, action }) {
  return <div className="rounded-2xl border border-dashed border-[#d9e3d9] bg-white px-5 py-12 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-moss text-forest"><BookOpen size={22} /></span><h3 className="mt-4 font-bold">{title}</h3><p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[#839087]">{detail}</p>{action && <div className="mt-4">{action}</div>}</div>;
}

function ErrorPanel({ message }) {
  return <div className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</div>;
}
