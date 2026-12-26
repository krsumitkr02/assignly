(() => {
const iconPaths = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M7 7h10v10"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  filter: '<path d="M4 7h16M7 12h10m-7 5h4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 3.1a4 4 0 0 1 0 7.8M20 21v-2a4 4 0 0 0-3-3.9"/><circle cx="10" cy="7" r="4"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h.01"/>',
};

const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name] || iconPaths.spark}</svg>`;
const readStore = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Unable to read ${key} from local storage.`, error);
    return fallback;
  }
};
const saveStore = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Unable to save ${key} to local storage.`, error);
    showToast('Your browser could not save this change. Please check storage settings.');
  }
};

let assignments = [];
let submissions = [];
let savedIds = readStore('assignlySaved', []);
let user = null;
let supabase = null;
let setRememberSession = () => {};
let authReady = false;
let assignmentsLoading = true;
let assignmentsLoadError = '';
let selectedSubject = 'All';
let searchQuery = '';
let marketplaceTab = 'All assignments';
let assignmentSort = 'recent';
let maxPriceFilter = '';
let deadlineFilter = '';
let mobileNavOpen = false;
let toastTimer;

const subjects = ['All', 'Business', 'Computer science', 'Economics', 'Literature', 'Marketing', 'Environmental science', 'Other'];
const branches = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Business / Management',
  'Commerce',
  'Arts / Humanities',
  'Science',
  'Other',
];
const semesters = Array.from({ length: 8 }, (_, index) => index + 1);
const currencyInr = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
}).format(Number(amount));
const formattedDate = (date) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(new Date(`${date}T00:00:00`));

function mapAssignment(row, profileNames) {
  const accentBySubject = {
    Business: 'peach',
    'Computer science': 'mint',
    Economics: 'lavender',
    Literature: 'blue',
    Marketing: 'lavender',
    'Environmental science': 'mint',
    Other: 'peach',
  };
  const filePath = row.attachment_url || '';
  const rawFileName = filePath.split('/').pop().replace(/^[0-9a-f-]+-/i, '');
  let attachmentName = rawFileName;
  try {
    attachmentName = decodeURIComponent(rawFileName);
  } catch (error) {
    console.warn('Assignment file name contains invalid URL encoding.', error);
  }
  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    branch: row.branch,
    semester: row.semester === null ? null : Number(row.semester),
    subject: row.subject,
    description: row.description,
    budget: Number(row.price),
    due: formattedDate(row.submission_date),
    submission_date: row.submission_date,
    attachmentPath: filePath,
    attachmentName: filePath ? attachmentName : '',
    accepted_by: row.accepted_by,
    status: row.status,
    postedBy: profileNames.get(row.user_id) || 'ASSIGNLY member',
    postedAt: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(row.created_at)),
    tag: row.subject,
    accent: accentBySubject[row.subject] || 'blue',
    created: Date.parse(row.created_at),
  };
}

async function loadAssignments() {
  if (!supabase) {
    assignments = [];
    submissions = [];
    assignmentsLoading = false;
    if (!assignmentsLoadError) {
      assignmentsLoadError = 'Supabase is unavailable. Add the Project URL and anon/publishable key to supabase-config.js.';
    }
    render();
    return;
  }
  assignmentsLoadError = '';
  assignmentsLoading = true;
  const { data, error } = await supabase
    .from('assignments')
    .select('id, user_id, title, branch, semester, subject, description, price, submission_date, attachment_url, accepted_by, status, created_at')
    .order('created_at', { ascending: false });
  if (error) {
    assignmentsLoading = false;
    assignmentsLoadError = error.message || 'Assignments could not be loaded.';
    console.error('Unable to load assignments.', error);
    showToast(error.message || 'Assignments could not be loaded.');
    render();
    return;
  }

  const userIds = [...new Set((data || []).map((assignment) => assignment.user_id))];
  const profileNames = new Map();
  if (userIds.length) {
    const { data: profiles, error: profileError } = await supabase
      .from('public_profiles')
      .select('id, full_name')
      .in('id', userIds);
    if (profileError) {
      assignmentsLoading = false;
      assignmentsLoadError = profileError.message || 'Assignment poster details could not be loaded.';
      console.error('Unable to load assignment poster profiles.', profileError);
      showToast(profileError.message || 'Assignment poster details could not be loaded.');
      render();
      return;
    }
    profiles.forEach((profile) => profileNames.set(profile.id, profile.full_name));
  }

  let submissionRows = [];
  if (user && data?.length) {
    const { data: participantSubmissions, error: submissionError } = await supabase
      .from('assignment_submissions')
      .select('id, assignment_id, submitted_by, file_url, status, created_at')
      .in('assignment_id', data.map((assignment) => assignment.id))
      .order('created_at', { ascending: false });
    if (submissionError) {
      assignmentsLoading = false;
      assignmentsLoadError = submissionError.message || 'Submission details could not be loaded.';
      console.error('Unable to load assignment submissions.', submissionError);
      showToast(submissionError.message || 'Submission details could not be loaded.');
      render();
      return;
    }
    submissionRows = participantSubmissions || [];
  }
  submissions = submissionRows.map((submission) => {
    const rawFileName = submission.file_url.split('/').pop().replace(/^[0-9a-f-]+-/i, '');
    let fileName = rawFileName;
    try {
      fileName = decodeURIComponent(rawFileName);
    } catch (error) {
      console.warn('Submission file name contains invalid URL encoding.', error);
    }
    return { ...submission, fileName };
  });
  const latestSubmissionByAssignment = new Map();
  submissions.forEach((submission) => {
    if (!latestSubmissionByAssignment.has(submission.assignment_id)) {
      latestSubmissionByAssignment.set(submission.assignment_id, submission);
    }
  });
  assignments = (data || []).map((assignment) => ({
    ...mapAssignment(assignment, profileNames),
    latestSubmission: latestSubmissionByAssignment.get(assignment.id) || null,
  }));
  assignmentsLoading = false;
  render();
}

const route = () => {
  const path = location.hash.replace(/^#\/?/, '').split(/[?#]/)[0];
  return path || 'home';
};
const requestedDestination = () => {
  const next = new URLSearchParams(location.hash.split('?')[1] || '').get('next');
  return ['upload', 'dashboard', 'marketplace'].includes(next) ? next : null;
};
const authHref = (page) => {
  const next = requestedDestination();
  return `#/${page}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
};
const postAssignmentHref = () => user ? '#/upload' : '#/login?next=upload';
const navigate = (path) => {
  location.hash = `/${path}`;
  mobileNavOpen = false;
};
const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
const showToast = (message) => {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3000);
};

function navbar(current) {
  const links = [
    ['Marketplace', 'marketplace'],
    ['How it works', 'home?section=how-it-works'],
    ['About', 'home?section=about'],
  ];
  return `<div class="announcement"><span class="announcement-dot"></span> Your next great opportunity is one click away. <a href="#/marketplace">Explore assignments ${icon('arrow', 14)}</a></div>
    <header class="site-header">
      <a class="brand" href="#/home" aria-label="ASSIGNLY home"><span class="brand-mark">a<span>.</span></span><span class="brand-name">ASSIGNLY</span></a>
      <button class="mobile-menu" data-action="toggle-nav" aria-label="Toggle navigation">${icon('menu')}</button>
      <nav class="main-nav ${mobileNavOpen ? 'is-open' : ''}" aria-label="Main navigation">
        ${links.map(([label, path]) => `<a class="${(path === current || path.startsWith(`${current}?`)) ? 'active' : ''}" href="#/${path}">${label}</a>`).join('')}
      </nav>
      <div class="header-actions">${user
        ? `<a class="text-link" href="#/dashboard">My dashboard</a><button class="button button-dark button-small" data-action="logout">Log out</button>`
        : `<a class="text-link" href="#/login">Log in</a><a class="button button-dark button-small" href="#/signup">Get started <span>${icon('arrowUpRight', 15)}</span></a>`}
      </div>
    </header>`;
}

function footer() {
  return `<footer class="footer"><a class="brand" href="#/home"><span class="brand-mark">a<span>.</span></span><span class="brand-name">ASSIGNLY</span></a><span>Make room for your best work.</span><span>© ${new Date().getFullYear()} Assignly, Inc.</span></footer>`;
}

function avatar(name, className = '') {
  return `<span class="avatar ${className}" aria-label="${escapeHtml(name)}">${escapeHtml(initials(name))}</span>`;
}

function assignmentCard(item, compact = false) {
  const saved = savedIds.includes(item.id);
  const canDownload = Boolean(user) && (
    item.status === 'available'
    || user.id === item.user_id
    || user.id === item.accepted_by
  );
  const action = item.status === 'available'
    ? user?.id === item.user_id
      ? `<button class="button button-outline button-apply" type="button" disabled>Your posting</button>`
      : user
        ? `<button class="button button-dark button-apply" data-action="accept" data-id="${escapeHtml(item.id)}">Accept assignment ${icon('arrowUpRight', 15)}</button>`
        : `<a class="button button-outline button-apply" href="#/login">Log in to accept</a>`
    : `<span class="post-status">${escapeHtml(item.status.replaceAll('_', ' ').toUpperCase())}</span>`;
  return `<article class="assignment-card ${compact ? 'compact-card' : ''}">
    <div class="card-topline"><span class="assignment-kind ${item.accent}">${escapeHtml(item.tag)}</span>
      <button class="icon-button favorite-button ${saved ? 'is-saved' : ''}" data-action="save" data-id="${escapeHtml(item.id)}" aria-label="${saved ? 'Remove saved assignment' : 'Save assignment'}">${icon('heart', 18)}</button></div>
    <div class="subject-label">${escapeHtml(item.branch || 'Branch not specified')}${item.semester ? ` <span>·</span> Semester ${item.semester}` : ''}</div>
    <h3>${escapeHtml(item.title)}</h3>
    <p class="assignment-description">${escapeHtml(item.description)}</p>
    <div class="card-meta"><span>${icon('clock', 15)} ${escapeHtml(item.due)}</span><span>Posted ${escapeHtml(item.postedAt)}</span><span>${avatar(item.postedBy)} ${escapeHtml(item.postedBy)}</span></div>
    ${item.attachmentPath ? `<div class="card-file">${icon('file', 15)}<span title="${escapeHtml(item.attachmentName)}">${escapeHtml(item.attachmentName)}</span>${canDownload ? `<button class="text-link" data-action="download-assignment" data-id="${escapeHtml(item.id)}">Download PDF</button>` : item.status === 'available' ? `<a class="text-link" href="#/login">Log in to download</a>` : ''}</div>` : ''}
    <div class="card-bottom"><div><small>Student budget</small><strong>${currencyInr(item.budget)}</strong></div>${action}</div>
  </article>`;
}

function homePage() {
  const featured = assignments.filter((item) => item.status === 'available' && item.submission_date >= localToday()).slice(0, 3);
  const previewJobs = featured.length
    ? featured.map((item) => `<div class="preview-job"><span class="mini-art mini-${item.accent}">${icon('file', 21)}</span><span class="preview-job-title"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subject)}</small></span><strong class="preview-price">${currencyInr(item.budget)}</strong></div>`).join('')
    : `<div class="preview-empty">${assignmentsLoadError ? 'Connect Supabase to see live opportunities.' : 'New assignments will appear here.'}</div>`;
  return `${navbar('home')}
    <main>
      <section class="hero content-wrap">
        <div class="hero-copy"><div class="eyebrow"><span class="eyebrow-icon">${icon('spark', 14)}</span> THE SMARTER WAY TO GET IT DONE</div>
          <h1>Big goals.<br /><span class="heading-accent">Better together.</span></h1>
          <p class="hero-subtitle">A little help goes a long way. Find expert support, take on meaningful work, and make your next big idea happen.</p>
          <div class="hero-actions"><a class="button button-dark button-large" href="#/marketplace">Explore assignments ${icon('arrowUpRight', 18)}</a><a class="button button-soft button-large" href="#/signup">Find your people ${icon('arrow', 17)}</a></div>
          <div class="social-proof">${avatar('Maya R.', 'avatar-a')}${avatar('Ethan W.', 'avatar-b')}${avatar('Leah P.', 'avatar-c')}<span><strong>12k+</strong> students making progress</span></div>
        </div>
        <div class="hero-art" aria-label="A preview of the Assignly marketplace">
          <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div>
          <div class="hero-blob blob-one"></div><div class="hero-blob blob-two"></div>
          <div class="floating-note note-top"><span class="note-icon">${icon('spark', 18)}</span><span><strong>Made for momentum</strong><small>Good work, good people.</small></span></div>
          <div class="preview-card">
            <div class="preview-heading"><span>FRESH OPPORTUNITIES</span><span class="live-pulse"></span></div>
            ${previewJobs}
            <a href="#/marketplace" class="preview-link">See all opportunities ${icon('arrow', 15)}</a>
          </div>
          <div class="floating-note note-bottom"><span class="note-avatar">JK</span><span><strong>A great match!</strong><small>2 min ago · just now</small></span><span class="note-check">${icon('check', 15)}</span></div>
          <div class="hero-sticker">${icon('spark', 25)}<span>BETTER<br/>TOGETHER</span></div>
        </div>
      </section>
      <section class="trust-strip content-wrap"><span>GOOD COMPANY FOR YOUR NEXT BIG THING</span><div class="trust-logos"><b>northstar<span>®</span></b><b class="trust-italic">campus club</b><b><span class="trust-shape">◈</span> studyfolk</b><b class="trust-wide">COMMON GROUND</b></div></section>
      <section class="feature-section" id="how-it-works"><div class="content-wrap">
        <div class="section-intro"><div><div class="eyebrow">HOW ASSIGNLY WORKS</div><h2>More than a marketplace.<br/>A <span class="heading-accent">better way forward.</span></h2></div><p>Whatever you’re working toward, the right people can help you get there. We make finding them the easy part.</p></div>
        <div class="feature-grid">
          <article class="feature-card"><div class="feature-number">01</div><div class="feature-illustration feature-search">${icon('search', 29)}<span class="illustration-spark">${icon('spark', 16)}</span></div><h3>Find your fit</h3><p>Explore thoughtful assignments and connect with opportunities that actually excite you.</p><a href="#/marketplace">Browse the marketplace ${icon('arrow', 15)}</a></article>
          <article class="feature-card featured-feature"><div class="feature-number">02</div><div class="feature-illustration feature-people">${icon('users', 29)}<span class="person-dot"></span></div><h3>Meet your people</h3><p>Share your skills or get a hand from a community that’s in your corner.</p><a href="#/signup">Join the community ${icon('arrow', 15)}</a></article>
          <article class="feature-card"><div class="feature-number">03</div><div class="feature-illustration feature-grow">${icon('arrowUpRight', 29)}<span class="grow-dot">+</span></div><h3>Make good things</h3><p>Get unstuck, build real experience, and give your next big idea some momentum.</p><a href="#/signup">Get started today ${icon('arrow', 15)}</a></article>
        </div>
      </div></section>
      <section class="cta-band content-wrap" id="about"><div class="cta-decoration">${icon('spark', 30)}</div><div><span class="eyebrow">READY WHEN YOU ARE</span><h2>Good work feels better<br/>when you’re <span>not doing it alone.</span></h2></div><a class="button button-light button-large" href="#/signup">Let’s make it happen ${icon('arrowUpRight', 18)}</a></section>
      <section class="latest-section content-wrap"><div class="section-heading"><div><div class="eyebrow">A FEW GOOD PLACES TO START</div><h2>Fresh on the <span class="heading-accent">board.</span></h2></div><a class="arrow-link" href="#/marketplace">View all assignments ${icon('arrowUpRight', 17)}</a></div>${featured.length ? `<div class="assignment-grid">${featured.map((item) => assignmentCard(item, true)).join('')}</div>` : `<div class="dashboard-empty"><span>${icon('file', 20)}</span><div><strong>${assignmentsLoadError ? 'Live assignments are unavailable.' : 'No assignments posted yet.'}</strong><p>${assignmentsLoadError ? escapeHtml(assignmentsLoadError) : 'Check back soon for new opportunities.'}</p></div><a href="#/marketplace">Explore the marketplace ${icon('arrow', 14)}</a></div>`}</section>
    </main>${footer()}`;
}

function marketplacePage() {
  let visible = assignments.filter((item) => item.status === 'available' && item.submission_date >= localToday());
  visible = visible.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()) || item.subject.toLowerCase().includes(searchQuery.toLowerCase()) || item.branch?.toLowerCase().includes(searchQuery.toLowerCase()) || item.description.toLowerCase().includes(searchQuery.toLowerCase()));
  if (selectedSubject !== 'All') visible = visible.filter((item) => item.subject === selectedSubject);
  if (marketplaceTab === 'Saved') visible = visible.filter((item) => savedIds.includes(item.id));
  if (marketplaceTab === 'My assignments') visible = visible.filter((item) => item.user_id === user?.id);
  if (maxPriceFilter && Number.isFinite(Number(maxPriceFilter))) {
    visible = visible.filter((item) => item.budget <= Number(maxPriceFilter));
  }
  if (deadlineFilter) visible = visible.filter((item) => item.submission_date <= deadlineFilter);
  visible.sort((first, second) => assignmentSort === 'budget'
    ? second.budget - first.budget
    : second.created - first.created);
  return `${navbar('marketplace')}<main class="content-wrap page-main">
    <section class="page-heading marketplace-heading"><div><div class="eyebrow">THE ASSIGNLY MARKETPLACE</div><h1>Find your next <span class="heading-accent">good thing.</span></h1><p>Great work starts with a good match. Take a look around.</p></div><a href="${postAssignmentHref()}" class="button button-dark">${icon('plus', 17)} Post an assignment</a></section>
    <section class="marketplace-toolbar"><label class="search-field">${icon('search', 19)}<input type="search" id="assignment-search" placeholder="Try a subject, skill, or keyword..." value="${escapeHtml(searchQuery)}" aria-label="Search assignments"/><kbd>⌘ K</kbd></label><button class="button button-soft filter-toggle" data-action="toggle-filters">${icon('filter', 17)} Filters</button></section>
    <div class="marketplace-tabs" role="tablist">${['All assignments', 'Saved', 'My assignments'].map((tab) => `<button role="tab" aria-selected="${marketplaceTab === tab}" class="market-tab ${marketplaceTab === tab ? 'selected' : ''}" data-action="market-tab" data-tab="${tab}">${tab}${tab === 'Saved' && savedIds.length ? `<span class="tab-count">${savedIds.length}</span>` : ''}</button>`).join('')}<span class="results-count">${assignmentsLoading ? 'Loading…' : `${visible.length} opportunities`}</span></div>
    <div class="marketplace-layout"><aside class="filter-sidebar"><div class="filter-title">Explore by subject <button class="clear-filters" data-action="clear-filters">Clear</button></div><div class="subject-filters">${subjects.map((subject) => `<button class="subject-filter ${selectedSubject === subject ? 'chosen' : ''}" data-action="subject" data-subject="${escapeHtml(subject)}"><span>${escapeHtml(subject)}</span>${subject === 'All' ? `<span class="subject-count">${assignments.filter((item) => item.status === 'available' && item.submission_date >= localToday()).length}</span>` : ''}</button>`).join('')}</div><div class="market-filters"><label>Maximum price (INR)<input id="filter-price" type="number" min="0" placeholder="Any price" value="${escapeHtml(maxPriceFilter)}"/></label><label>Deadline on or before<input id="filter-deadline" type="date" value="${escapeHtml(deadlineFilter)}"/></label></div><div class="sidebar-note"><span class="sidebar-note-icon">${icon('spark', 19)}</span><strong>Have a good one?</strong><p>Share your assignment with a community ready to help.</p><a href="${postAssignmentHref()}">Post an assignment ${icon('arrow', 14)}</a></div></aside>
      <section class="results-area"><div class="results-toolbar"><span>Showing <strong>${assignmentsLoading ? '…' : visible.length}</strong> thoughtful opportunities</span><label>Sort by <select id="sort-assignments" aria-label="Sort assignments"><option value="recent" ${assignmentSort === 'recent' ? 'selected' : ''}>Most recent</option><option value="budget" ${assignmentSort === 'budget' ? 'selected' : ''}>Highest budget</option></select></label></div>
      <div class="assignment-grid marketplace-grid">${assignmentsLoading ? `<div class="empty-state" role="status"><p>Loading assignments…</p></div>` : assignmentsLoadError ? `<div class="empty-state" role="alert"><h3>Assignments could not be loaded.</h3><p>${escapeHtml(assignmentsLoadError)}</p><button class="button button-outline" data-action="reload-assignments">Try again</button></div>` : visible.length ? visible.map((item) => assignmentCard(item)).join('') : `<div class="empty-state"><span class="empty-icon">${icon(marketplaceTab === 'Saved' ? 'heart' : 'search', 25)}</span><h3>${marketplaceTab === 'Saved' ? 'Nothing saved just yet.' : 'No matches this time.'}</h3><p>${marketplaceTab === 'Saved' ? 'Tap the heart on an assignment to keep it close.' : 'Try a different search or clear your filters to see more.'}</p><button class="button button-outline" data-action="clear-filters">Show all assignments</button></div>`}</div></section></div></main>${footer()}`;
}

function authPage(mode) {
  const signup = mode === 'signup';
  const forgot = mode === 'forgot-password';
  const reset = mode === 'reset-password';
  const heading = signup
    ? 'Make room for<br/><span class="heading-accent">what’s next.</span>'
    : forgot
      ? 'Let’s get you<br/><span class="heading-accent">back in.</span>'
      : reset
        ? 'Choose a new<br/><span class="heading-accent">password.</span>'
        : 'Welcome<br/><span class="heading-accent">back.</span>';
  const eyebrow = signup ? 'A GOOD PLACE TO BEGIN' : forgot || reset ? 'ACCOUNT RECOVERY' : 'GOOD TO HAVE YOU BACK';
  const intro = signup
    ? 'Find your people, find your focus, and make something good happen.'
    : forgot
      ? 'We’ll email you a secure link to reset your password.'
      : reset
        ? 'Choose a new password for your ASSIGNLY account.'
        : 'Your next big idea is right where you left it.';
  const emailField = `<label>Email address<input name="email" type="email" placeholder="you@college.edu" autocomplete="email" required/></label>`;
  const passwordField = (name, label) => `<label>${label}<input name="${name}" type="password" placeholder="At least 8 characters" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required/></label>`;
  let fields = '';
  if (signup) {
    fields = `<label>Your name<input name="name" type="text" placeholder="e.g. Alex Morgan" autocomplete="name" maxlength="120" required/></label>${emailField}${passwordField('password', 'Password')}${passwordField('confirmPassword', 'Confirm password')}<label class="checkbox-label"><input name="terms" type="checkbox" required/><span>I agree to the <a href="#/home">Terms</a> and <a href="#/home">Privacy Policy</a>.</span></label>`;
  } else if (forgot) {
    fields = emailField;
  } else if (reset) {
    fields = `${passwordField('password', 'New password')}${passwordField('confirmPassword', 'Confirm new password')}`;
  } else {
    fields = `${emailField}${passwordField('password', 'Password')}<div class="form-utility"><label class="checkbox-label"><input name="remember" type="checkbox" checked/><span>Remember me</span></label><a href="${authHref('forgot-password')}">Forgot password?</a></div>`;
  }
  const buttonText = signup ? 'Create your account' : forgot ? 'Send reset link' : reset ? 'Update password' : 'Log in';
  return `<main class="auth-layout"><section class="auth-panel"><a class="brand auth-brand" href="#/home"><span class="brand-mark">a<span>.</span></span><span class="brand-name">ASSIGNLY</span></a><div class="auth-content"><div class="eyebrow">${eyebrow}</div><h1>${heading}</h1><p>${intro}</p>
    ${requestedDestination() === 'upload' && mode === 'login' ? `<p class="field-hint" role="status">Log in to post your assignment. After login, you’ll return to the posting form.</p>` : ''}
    <form id="auth-form" class="auth-form" data-mode="${mode}">${fields}<button class="button button-dark button-large auth-submit" type="submit">${buttonText} ${icon('arrowUpRight', 17)}</button>${!signup && !forgot && !reset ? `<div class="auth-divider"><span></span> OR CONTINUE WITH <span></span></div><button type="button" class="social-button" data-action="social-login"><span class="google-g">G</span> Continue with Google</button>` : ''}</form>
    <p class="auth-switch">${forgot || reset ? 'Remembered your password?' : signup ? 'Already part of the crew?' : 'New around here?'} <a href="${authHref(signup || forgot || reset ? 'login' : 'signup')}">${signup || forgot || reset ? 'Log in' : 'Create an account'}</a></p>${!forgot && !reset ? `<p class="auth-terms">By continuing, you agree to our <a href="#/home">Terms</a> and <a href="#/home">Privacy Policy</a>.</p>` : ''}</div><a class="auth-back" href="#/home">← Back to ASSIGNLY</a></section>
    <aside class="auth-visual"><div class="auth-orb"></div><div class="auth-visual-copy"><span class="eyebrow">GOOD WORK, GOOD PEOPLE</span><h2>Make space<br/>for a little <i>more.</i></h2><p>Not everything has to be figured out alone.</p><div class="auth-quote"><div class="quote-stars">★★★★★</div><p>“I found the right help and a community that genuinely wants me to do well.”</p><div class="quote-person">${avatar('Maya R.')}<span><strong>Maya R.</strong><small>ASSIGNLY member</small></span></div></div></div><div class="auth-decoration">a<span>.</span></div><div class="auth-visual-footer">A LITTLE HELP GOES A LONG WAY.</div></aside></main>`;
}

function uploadPage() {
  return `${navbar('')}<main class="content-wrap page-main narrow-main"><a class="back-link" href="#/marketplace">← Back to marketplace</a><section class="page-heading upload-heading"><div><div class="eyebrow">SHARE WHAT YOU’RE WORKING ON</div><h1>Post an <span class="heading-accent">assignment.</span></h1><p>Tell the community a little about what you need. A good match is just around the corner.</p></div></section>
    <form id="upload-form" class="upload-form"><div class="form-section-title"><span>01</span><div><h2>The essentials</h2><p>Start with the details that make a great first impression.</p></div></div>
      <label>Assignment title<input name="title" type="text" placeholder="e.g. Consumer behavior case study" required maxlength="120"/></label>
      <div class="form-row"><label>Branch<select name="branch" required><option value="">Select a branch</option>${branches.map((branch) => `<option value="${escapeHtml(branch)}">${escapeHtml(branch)}</option>`).join('')}</select></label><label>Semester<select name="semester" required><option value="">Select a semester</option>${semesters.map((semester) => `<option value="${semester}">Semester ${semester}</option>`).join('')}</select></label></div>
      <label>Subject<select name="subject" required><option value="">Choose a subject</option>${subjects.slice(1).map((subject) => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join('')}</select></label>
      <label>What do you need help with?<textarea name="description" placeholder="Share the goals, key requirements, or anything else that will help the right person understand your assignment." rows="5" required maxlength="600"></textarea><span class="field-hint">A few thoughtful details help you find a better match.</span></label>
      <div class="form-section-title form-section-spaced"><span>02</span><div><h2>Set the details</h2><p>Set a fair budget and let everyone know when it’s due.</p></div></div>
      <div class="form-row"><label>Fixed price (INR) <span class="input-with-prefix"><span>₹</span><input name="price" type="number" min="1" max="1000000" step="0.01" placeholder="e.g. 1500" required/></span></label><label>Submission deadline<input name="submission_date" type="date" min="${localToday()}" required/></label></div>
      <label>Assignment brief (PDF)<span class="upload-dropzone"><input type="file" name="brief" accept="application/pdf,.pdf" data-action="file-upload" aria-label="Upload assignment brief PDF" required/><span class="upload-icon">${icon('upload', 21)}</span><strong>Drop a PDF here, or <u>browse</u></strong><small>PDF only · Up to 10 MB</small></span></label>
      <div class="upload-footer"><span>${icon('check', 16)} Your assignment will be shared with the ASSIGNLY community.</span><div class="upload-submit-group"><button class="button button-dark button-large" type="submit"><span data-submit-label data-default-label="Post assignment">Post assignment</span> ${icon('arrowUpRight', 17)}</button>${uploadProgressMarkup()}</div></div></form></main>${footer()}`;
}

function uploadProgressMarkup() {
  return '<div class="upload-progress" hidden role="status" aria-live="polite"><span class="upload-progress-message"></span><span class="upload-progress-track"><span></span></span></div>';
}

function beginFileSubmission(form, message) {
  if (form.dataset.submitting === 'true') return false;
  form.dataset.submitting = 'true';
  form.setAttribute('aria-busy', 'true');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.querySelector('[data-submit-label]').textContent = 'Please wait…';
  updateFileSubmissionProgress(form, message);
  return true;
}

function updateFileSubmissionProgress(form, message) {
  const progress = form.querySelector('.upload-progress');
  progress.querySelector('.upload-progress-message').textContent = message;
  progress.hidden = false;
}

function endFileSubmission(form) {
  form.dataset.submitting = 'false';
  form.removeAttribute('aria-busy');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = false;
  button.querySelector('[data-submit-label]').textContent = button.querySelector('[data-submit-label]').dataset.defaultLabel;
  const progress = form.querySelector('.upload-progress');
  progress.hidden = true;
  progress.querySelector('.upload-progress-message').textContent = '';
}

function localToday() {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60000;
  return new Date(today.getTime() - offset).toISOString().slice(0, 10);
}

function dashboardAssignmentRows(items) {
  return items.length
    ? `<div class="own-assignment-list">${items.map((item) => `<article class="own-assignment"><span class="mini-art mini-${item.accent}">${icon('file', 20)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml([item.branch, item.semester ? `Semester ${item.semester}` : null, item.subject, `Due ${item.due}`].filter(Boolean).join(' · '))}</small></div><span class="own-budget">${currencyInr(item.budget)}</span><span class="post-status">${escapeHtml(item.status.replaceAll('_', ' ').toUpperCase())}</span>${item.attachmentPath && (item.user_id === user.id || item.accepted_by === user.id) ? `<button class="text-link" data-action="download-assignment" data-id="${escapeHtml(item.id)}">Original PDF</button>` : ''}${submissionControls(item)}</article>`).join('')}</div>`
    : `<div class="dashboard-empty post-empty"><span>${icon('file', 20)}</span><div><strong>Nothing here yet.</strong><p>Assignments will appear here as you use the marketplace.</p></div></div>`;
}

function submissionControls(item) {
  const submission = item.latestSubmission;
  const isOwner = item.user_id === user.id;
  const isAssignee = item.accepted_by === user.id;

  if (isOwner && submission?.status === 'submitted') {
    return `<div class="submission-actions"><span class="submission-file">${escapeHtml(submission.fileName)}</span><button class="text-link" data-action="download-submission" data-id="${escapeHtml(item.id)}">Download submission</button><button class="button button-outline button-apply" data-action="review-submission" data-id="${escapeHtml(submission.id)}" data-approved="false">Request revision</button><button class="button button-dark button-apply" data-action="review-submission" data-id="${escapeHtml(submission.id)}" data-approved="true">Approve</button></div>`;
  }
  if (isAssignee && ['accepted', 'revision_requested'].includes(item.status)) {
    return `<form class="submission-form" data-assignment-id="${escapeHtml(item.id)}"><label>Completed PDF<input type="file" name="submission" accept="application/pdf,.pdf" data-action="submission-file" required/></label><button class="button button-dark button-apply" type="submit"><span data-submit-label data-default-label="Submit PDF">Submit PDF</span></button>${uploadProgressMarkup()}</form>`;
  }
  if (submission) {
    return `<span class="submission-file">${escapeHtml(submission.fileName)} · ${escapeHtml(submission.status.replaceAll('_', ' '))}</span>`;
  }
  return '';
}

function dashboardPage() {
  const myAssignments = assignments.filter((item) => item.user_id === user.id);
  const acceptedAssignments = assignments.filter((item) => item.accepted_by === user.id);
  const availableAssignments = assignments.filter((item) => item.status === 'available' && item.submission_date >= localToday() && item.user_id !== user.id);
  const submittedAssignments = assignments.filter((item) => item.status === 'submitted' && (item.user_id === user.id || item.accepted_by === user.id));
  const completedAssignments = assignments.filter((item) => item.status === 'completed' && (item.user_id === user.id || item.accepted_by === user.id));
  const approvedEarnings = completedAssignments
    .filter((item) => item.accepted_by === user.id)
    .reduce((total, item) => total + item.budget, 0);
  const approvedRewards = completedAssignments
    .filter((item) => item.user_id === user.id)
    .reduce((total, item) => total + item.budget, 0);
  const saved = assignments.filter((item) => savedIds.includes(item.id));
  return `${navbar('')}<main class="content-wrap page-main dashboard-main"><section class="dashboard-welcome"><div class="welcome-copy"><div class="eyebrow">YOUR ASSIGNLY SPACE</div><h1>Hey, ${escapeHtml(user.name.split(' ')[0])}. <span class="heading-accent">You’re right on track.</span></h1><p>A little progress is still progress. Here’s where you’re at.</p></div><div class="welcome-avatar">${escapeHtml(initials(user.name))}</div></section>
    <section class="dashboard-stats"><article class="stat-card stat-mint"><span class="stat-icon">${icon('file', 21)}</span><span class="stat-label">Assignments posted</span><strong>${myAssignments.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Your ideas in motion</span></article><article class="stat-card stat-lavender"><span class="stat-icon">${icon('users', 21)}</span><span class="stat-label">Assignments accepted</span><strong>${acceptedAssignments.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Work you’ve taken on</span></article><article class="stat-card stat-peach"><span class="stat-icon">${icon('search', 21)}</span><span class="stat-label">Available assignments</span><strong>${availableAssignments.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Open to accept</span></article><article class="stat-card stat-lavender"><span class="stat-icon">${icon('check', 21)}</span><span class="stat-label">Assignments completed</span><strong>${completedAssignments.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Approved submissions</span></article><article class="stat-card stat-mint"><span class="stat-icon">${icon('wallet', 21)}</span><span class="stat-label">Approved earnings</span><strong class="stat-amount">${currencyInr(approvedEarnings)}</strong><span class="stat-foot">Completed work value · payout not processed</span></article><article class="stat-card stat-peach"><span class="stat-icon">${icon('wallet', 21)}</span><span class="stat-label">Rewards approved</span><strong class="stat-amount">${currencyInr(approvedRewards)}</strong><span class="stat-foot">Completed posted work · payout not processed</span></article></section>
    <section class="dashboard-columns"><div class="dashboard-section"><div class="section-heading compact-heading"><div><div class="eyebrow">ON YOUR RADAR</div><h2>Saved for later</h2></div><a class="arrow-link" href="#/marketplace">Explore more ${icon('arrowUpRight', 16)}</a></div>${saved.length ? `<div class="assignment-grid dashboard-cards">${saved.slice(0, 2).map((item) => assignmentCard(item, true)).join('')}</div>` : `<div class="dashboard-empty"><span>${icon('heart', 20)}</span><div><strong>Nothing saved just yet.</strong><p>Keep an eye out for something that feels right.</p></div><a href="#/marketplace">Explore the marketplace ${icon('arrow', 14)}</a></div>`}</div>
      <aside class="dashboard-aside"><div class="aside-card"><div class="aside-card-icon">${icon('plus', 19)}</div><h3>Have a project in mind?</h3><p>Find the right person to help you bring it to life.</p><a class="button button-dark button-small" href="${postAssignmentHref()}">Post an assignment ${icon('arrowUpRight', 14)}</a></div><div class="aside-help"><span>${icon('spark', 17)}</span><p>A great match starts with a clear brief. <a href="${postAssignmentHref()}">Here’s a good place to start.</a></p></div></aside></section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">WHAT YOU’VE PUT OUT THERE</div><h2>My uploaded assignments</h2></div><a href="${postAssignmentHref()}" class="button button-outline button-small">${icon('plus', 15)} New assignment</a></div>${dashboardAssignmentRows(myAssignments)}</section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">WORK YOU’VE TAKEN ON</div><h2>My accepted assignments</h2></div><a href="#/marketplace" class="arrow-link">Browse available work ${icon('arrowUpRight', 16)}</a></div>${dashboardAssignmentRows(acceptedAssignments)}</section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">OPEN OPPORTUNITIES</div><h2>Available assignments (${availableAssignments.length})</h2></div><a href="#/marketplace" class="arrow-link">Explore marketplace ${icon('arrowUpRight', 16)}</a></div>${dashboardAssignmentRows(availableAssignments.slice(0, 5))}</section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">SUBMISSION STATUS</div><h2>Submitted assignments (${submittedAssignments.length})</h2></div></div>${dashboardAssignmentRows(submittedAssignments)}</section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">FINISHED WORK</div><h2>Completed assignments (${completedAssignments.length})</h2></div></div>${dashboardAssignmentRows(completedAssignments)}</section></main>${footer()}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

async function loadProfile(authUser) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, avatar_url, college')
    .eq('id', authUser.id)
    .single();
  if (error) throw error;
  user = {
    id: data.id,
    name: data.full_name,
    email: data.email,
    avatarUrl: data.avatar_url,
    college: data.college,
  };
}

function requireSupabase() {
  if (supabase) return true;
  showToast('Supabase is not configured. Add the Project URL and anon/publishable key to supabase-config.js, then reload.');
  return false;
}

async function validatePdf(file) {
  if (!isPdfFile(file)) return false;
  return (await file.slice(0, 5).text()) === '%PDF-';
}

function isPdfFile(file) {
  return file.name.toLowerCase().endsWith('.pdf')
    && (!file.type || file.type === 'application/pdf');
}

async function removeAssignmentDraft(assignmentId, storagePath) {
  if (storagePath) {
    const { error: storageError } = await supabase.storage
      .from('assignment-files')
      .remove([storagePath]);
    if (storageError) console.error('Unable to remove the failed assignment upload.', storageError);
  }
  const { error } = await supabase.from('assignments').delete().eq('id', assignmentId);
  if (error) console.error('Unable to remove the failed assignment draft.', error);
}

async function handleUploadSubmit(form) {
  if (!requireSupabase()) return;
  if (!user) {
    showToast('Log in before posting an assignment. You’ll return here after login.');
    navigate('login?next=upload');
    return;
  }
  if (!beginFileSubmission(form, 'Checking your PDF…')) return;

  let assignmentId;
  let storagePath;
  try {
    const values = new FormData(form);
    const title = String(values.get('title') || '').trim();
    const branch = String(values.get('branch') || '');
    const semester = Number(values.get('semester'));
    const subject = String(values.get('subject') || '');
    const description = String(values.get('description') || '').trim();
    const price = Number(values.get('price'));
    const submissionDate = String(values.get('submission_date') || '');
    const file = values.get('brief');

    if (!title || !branch || !Number.isInteger(semester) || semester < 1 || semester > 8 || !subject || !description || !Number.isFinite(price) || price <= 0 || !submissionDate) {
      showToast('Please choose a branch, semester, subject, and complete each required field.');
      return;
    }
    if (!(file instanceof File) || !file.name) {
      showToast('Choose the assignment PDF before posting.');
      return;
    }
    if (!(await validatePdf(file))) {
      showToast('Choose a valid PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('The PDF must be 10 MB or smaller.');
      return;
    }
    if (submissionDate < localToday()) {
      showToast('Choose a deadline that is today or later.');
      return;
    }

    updateFileSubmissionProgress(form, 'Saving assignment details…');
    const { data: assignment, error: insertError } = await supabase
      .from('assignments')
      .insert({
        user_id: user.id,
        title,
        branch,
        semester,
        subject,
        description,
        price,
        submission_date: submissionDate,
        status: 'available',
      })
      .select('id')
      .single();
    if (insertError) throw insertError;
    assignmentId = assignment.id;

    const safeFileName = file.name.normalize('NFKC')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^\.+/, '')
      .slice(-100) || 'assignment.pdf';
    storagePath = `${user.id}/${assignmentId}/${crypto.randomUUID()}-${safeFileName}`;
    updateFileSubmissionProgress(form, 'Uploading assignment PDF…');
    const { error: uploadError } = await supabase.storage
      .from('assignment-files')
      .upload(storagePath, file, { contentType: 'application/pdf', upsert: false });
    if (uploadError) throw uploadError;

    updateFileSubmissionProgress(form, 'Finishing your post…');
    const { error: updateError } = await supabase
      .from('assignments')
      .update({ attachment_url: storagePath })
      .eq('id', assignmentId);
    if (updateError) throw updateError;

    await loadAssignments();
    showToast('Your assignment is live in the marketplace.');
    navigate('marketplace');
  } catch (error) {
    console.error('Unable to post assignment.', error);
    if (assignmentId) await removeAssignmentDraft(assignmentId, storagePath);
    showToast(error.message || 'The assignment could not be posted. Please try again.');
  } finally {
    endFileSubmission(form);
  }
}

async function acceptAssignment(assignmentId, button) {
  if (!user) {
    showToast('Log in to accept an assignment.');
    navigate('login');
    return;
  }
  if (!requireSupabase()) return;
  button.disabled = true;
  try {
    const { error } = await supabase.rpc('accept_assignment', {
      p_assignment_id: assignmentId,
    });
    if (error) throw error;
    await loadAssignments();
    showToast('Assignment accepted. It is now in your dashboard.');
    navigate('dashboard');
  } catch (error) {
    console.error('Unable to accept assignment.', error);
    showToast(error.message || 'This assignment could not be accepted.');
  } finally {
    button.disabled = false;
  }
}

async function downloadAssignment(assignmentId) {
  if (!requireSupabase()) return;
  const assignment = assignments.find((item) => item.id === assignmentId);
  if (!assignment?.attachmentPath) {
    showToast('The assignment PDF is not available.');
    return;
  }
  if (!user || (
    assignment.status !== 'available'
    && user.id !== assignment.user_id
    && user.id !== assignment.accepted_by
  )) {
    showToast('Log in to preview available assignment PDFs. Only assignment participants can access PDFs after acceptance.');
    return;
  }
  const { data, error } = await supabase.storage
    .from('assignment-files')
    .createSignedUrl(assignment.attachmentPath, 60, { download: assignment.attachmentName });
  if (error) {
    console.error('Unable to create an assignment download link.', error);
    showToast(error.message || 'The assignment PDF could not be opened.');
    return;
  }
  const link = document.createElement('a');
  link.href = data.signedUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
}

async function submitAssignmentFile(form) {
  if (!requireSupabase()) return;
  if (!beginFileSubmission(form, 'Checking your PDF…')) return;
  const assignmentId = form.dataset.assignmentId;
  let storagePath;
  try {
    const file = new FormData(form).get('submission');
    if (!(file instanceof File) || !file.name) {
      showToast('Choose a completed assignment PDF to submit.');
      return;
    }
    if (!(await validatePdf(file))) {
      showToast('Choose a valid PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('The PDF must be 10 MB or smaller.');
      return;
    }

    const assignment = assignments.find((item) => item.id === assignmentId);
    if (!assignment || assignment.accepted_by !== user?.id || !['accepted', 'revision_requested'].includes(assignment.status)) {
      throw new Error('You are no longer authorized to submit work for this assignment.');
    }
    const safeFileName = file.name.normalize('NFKC')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^\.+/, '')
      .slice(-100) || 'submission.pdf';
    storagePath = `${user.id}/${assignmentId}/${crypto.randomUUID()}-${safeFileName}`;
    updateFileSubmissionProgress(form, 'Uploading completed PDF…');
    const { error: uploadError } = await supabase.storage
      .from('submission-files')
      .upload(storagePath, file, { contentType: 'application/pdf', upsert: false });
    if (uploadError) throw uploadError;

    updateFileSubmissionProgress(form, 'Submitting for review…');
    const { error: submitError } = await supabase.rpc('submit_assignment', {
      p_assignment_id: assignmentId,
      p_file_url: storagePath,
    });
    if (submitError) throw submitError;

    await loadAssignments();
    showToast('Your completed PDF has been submitted for review.');
  } catch (error) {
    console.error('Unable to submit assignment work.', error);
    if (storagePath) {
      const { error: cleanupError } = await supabase.storage
        .from('submission-files')
        .remove([storagePath]);
      if (cleanupError) console.error('Unable to remove the failed submission upload.', cleanupError);
    }
    showToast(error.message || 'The submission could not be uploaded.');
  } finally {
    endFileSubmission(form);
  }
}

async function downloadSubmission(assignmentId) {
  if (!requireSupabase()) return;
  const assignment = assignments.find((item) => item.id === assignmentId);
  const submission = assignment?.latestSubmission;
  if (!assignment || !submission || (user?.id !== assignment.user_id && user?.id !== assignment.accepted_by)) {
    showToast('Only the assignment owner and assigned student can download this submission.');
    return;
  }
  const { data, error } = await supabase.storage
    .from('submission-files')
    .createSignedUrl(submission.file_url, 60, { download: submission.fileName });
  if (error) {
    console.error('Unable to create a submission download link.', error);
    showToast(error.message || 'The submitted PDF could not be opened.');
    return;
  }
  const link = document.createElement('a');
  link.href = data.signedUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
}

async function reviewSubmission(submissionId, approved, button) {
  if (!requireSupabase()) return;
  button.disabled = true;
  try {
    const { error } = await supabase.rpc('review_assignment_submission', {
      p_submission_id: submissionId,
      p_approved: approved,
    });
    if (error) throw error;
    await loadAssignments();
    showToast(approved ? 'Submission approved. The assignment is complete.' : 'Revision requested. The student can upload a new PDF.');
  } catch (error) {
    console.error('Unable to review assignment submission.', error);
    showToast(error.message || 'The submission could not be reviewed.');
  } finally {
    button.disabled = false;
  }
}

async function handleAuthSubmit(form) {
  if (!requireSupabase()) return;

  const values = new FormData(form);
  const mode = form.dataset.mode;
  const email = String(values.get('email') || '').trim();
  const password = String(values.get('password') || '');
  const confirmation = String(values.get('confirmPassword') || '');
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    if (mode === 'signup') {
      const name = String(values.get('name') || '').trim();
      if (password.length < 8) throw new Error('Please use a password with at least 8 characters.');
      if (password !== confirmation) throw new Error('The passwords do not match.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      });
      if (error) throw error;
      if (data.session && data.user) {
        await loadProfile(data.user);
        showToast(`Welcome to ASSIGNLY, ${name.split(' ')[0]}!`);
        navigate(requestedDestination() || 'dashboard');
      } else {
        showToast('Your account was created. Check your email to verify it, then log in.');
        navigate(authHref('login').replace(/^#\//, ''));
      }
    } else if (mode === 'login') {
      setRememberSession(values.get('remember') === 'on');
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await loadProfile(data.user);
      showToast(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(requestedDestination() || 'dashboard');
    } else if (mode === 'forgot-password') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      });
      if (error) throw error;
      showToast('If an account exists for that email, a password reset link is on its way.');
      navigate('login');
    } else if (mode === 'reset-password') {
      if (password.length < 8) throw new Error('Please use a password with at least 8 characters.');
      if (password !== confirmation) throw new Error('The passwords do not match.');
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      if (!data.user) throw new Error('The password was not updated. Please request a new reset link.');
      await loadProfile(data.user);
      showToast('Your password has been updated.');
      navigate(requestedDestination() || 'dashboard');
    }
  } catch (error) {
    console.error('Authentication request failed.', error);
    showToast(error.message || 'Authentication failed. Please try again.');
  } finally {
    submitButton.disabled = false;
  }
}

async function signInWithGoogle(button) {
  if (!requireSupabase()) return;
  button.disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
    });
    if (error) throw error;
  } catch (error) {
    console.error('Google sign-in failed.', error);
    showToast(error.message || 'Google sign-in could not be started.');
    button.disabled = false;
  }
}

async function signOut() {
  if (!requireSupabase()) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Sign-out failed.', error);
    showToast(error.message || 'Could not sign out. Please try again.');
    return;
  }
  user = null;
  showToast('You have been logged out.');
  navigate('home');
  render();
}

async function initializeAuth() {
  const backend = window.assignlySupabaseClient;
  if (!backend) {
    assignmentsLoadError = 'The Supabase browser client did not load. Check your internet connection and reload the page.';
    authReady = true;
    await loadAssignments();
    return;
  }

  supabase = backend.client;
  setRememberSession = backend.setRememberSession;

  if (!supabase) {
    if (!backend.isConfigured) {
      assignmentsLoadError = 'Add your Supabase Project URL and anon/publishable key to supabase-config.js, then reload the page.';
    } else {
      assignmentsLoadError = 'Supabase could not be initialized. Check that the Project URL and public key are correct.';
    }
    authReady = true;
    await loadAssignments();
    return;
  }

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION') return;
    if (event === 'PASSWORD_RECOVERY') {
      authReady = true;
      user = null;
      navigate('reset-password');
      return;
    }
    if (event === 'SIGNED_OUT') {
      user = null;
      authReady = true;
      if (['dashboard', 'upload'].includes(route())) navigate('login');
      else render();
      void loadAssignments();
      return;
    }
    if (!session?.user) return;

    authReady = false;
    queueMicrotask(async () => {
      try {
        await loadProfile(session.user);
      } catch (error) {
        console.error('Unable to load the signed-in user profile.', error);
        showToast('You are signed in, but your profile could not be loaded. Please try again.');
      } finally {
        authReady = true;
        render();
        await loadAssignments();
      }
    });
  });

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Unable to restore the authentication session.', error);
    showToast('Your session could not be restored. Please log in again.');
  } else if (data.session?.user) {
    try {
      await loadProfile(data.session.user);
    } catch (profileError) {
      console.error('Unable to load the signed-in user profile.', profileError);
      showToast('You are signed in, but your profile could not be loaded. Please try again.');
    }
  }
  authReady = true;
  render();
  await loadAssignments();
}

function render() {
  const current = route();
  const app = document.querySelector('#app');
  if ((current === 'dashboard' || current === 'upload') && !authReady) {
    app.innerHTML = `<main class="content-wrap page-main"><p role="status">Checking your session…</p></main>`;
    return;
  }
  if ((current === 'dashboard' || current === 'upload') && !user) {
    if (current === 'upload') showToast('Log in to post an assignment. You’ll return to the form after login.');
    navigate(`login${current === 'upload' ? '?next=upload' : ''}`);
    return;
  }
  if (current === 'marketplace') app.innerHTML = marketplacePage();
  else if (['login', 'signup', 'forgot-password', 'reset-password'].includes(current)) app.innerHTML = authPage(current);
  else if (current === 'upload') app.innerHTML = uploadPage();
  else if (current === 'dashboard') app.innerHTML = dashboardPage();
  else app.innerHTML = homePage();
  const section = new URLSearchParams(location.hash.split('?')[1] || '').get('section');
  if (section) requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }));
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id, subject, tab } = button.dataset;
  if (action === 'toggle-nav') {
    mobileNavOpen = !mobileNavOpen;
    document.querySelector('.main-nav')?.classList.toggle('is-open', mobileNavOpen);
  } else if (action === 'logout') {
    void signOut();
  } else if (action === 'save') {
    savedIds = savedIds.includes(id) ? savedIds.filter((savedId) => savedId !== id) : [...savedIds, id];
    saveStore('assignlySaved', savedIds);
    showToast(savedIds.includes(id) ? 'Saved for later. Good choice.' : 'Removed from your saved assignments.');
    render();
  } else if (action === 'subject') {
    selectedSubject = subject;
    render();
  } else if (action === 'market-tab') {
    marketplaceTab = tab;
    render();
  } else if (action === 'clear-filters') {
    selectedSubject = 'All';
    searchQuery = '';
    marketplaceTab = 'All assignments';
    maxPriceFilter = '';
    deadlineFilter = '';
    render();
  } else if (action === 'toggle-filters') {
    document.querySelector('.filter-sidebar')?.classList.toggle('filters-open');
  } else if (action === 'accept') {
    void acceptAssignment(id, button);
  } else if (action === 'download-assignment') {
    void downloadAssignment(id);
  } else if (action === 'download-submission') {
    void downloadSubmission(id);
  } else if (action === 'review-submission') {
    void reviewSubmission(id, button.dataset.approved === 'true', button);
  } else if (action === 'reload-assignments') {
    void loadAssignments();
  } else if (action === 'social-login') {
    void signInWithGoogle(button);
  }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'assignment-search') {
    searchQuery = event.target.value;
    const cursor = event.target.selectionStart;
    render();
    const input = document.querySelector('#assignment-search');
    input.focus();
    input.setSelectionRange(cursor, cursor);
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'sort-assignments') {
    assignmentSort = event.target.value;
    render();
  } else if (event.target.id === 'filter-price') {
    maxPriceFilter = event.target.value;
    render();
  } else if (event.target.id === 'filter-deadline') {
    deadlineFilter = event.target.value;
    render();
  } else if (['file-upload', 'submission-file'].includes(event.target.dataset.action)) {
    const file = event.target.files[0];
    if (file && !isPdfFile(file)) {
      event.target.value = '';
      showToast('Only PDF files are accepted.');
    } else if (file && file.size > 10 * 1024 * 1024) {
      event.target.value = '';
      showToast('That file is over 10 MB. Please choose a smaller PDF.');
    } else if (file) {
      const dropzone = event.target.closest('.upload-dropzone');
      if (dropzone) dropzone.querySelector('strong').textContent = file.name;
      else event.target.closest('label').firstChild.textContent = `Completed PDF · ${file.name}`;
    }
  }
});

document.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'auth-form') {
    await handleAuthSubmit(form);
  } else if (form.id === 'upload-form') {
    await handleUploadSubmit(form);
  } else if (form.matches('.submission-form')) {
    await submitAssignmentFile(form);
  }
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    const search = document.querySelector('#assignment-search');
    if (search) {
      event.preventDefault();
      search.focus();
    }
  } else if (event.key === 'Escape') {
    document.querySelector('.filter-sidebar')?.classList.remove('filters-open');
    document.querySelector('.main-nav')?.classList.remove('is-open');
    mobileNavOpen = false;
  }
});

window.addEventListener('hashchange', () => {
  mobileNavOpen = false;
  render();
});
void initializeAuth();
})();
