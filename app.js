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
const starterAssignments = [
  { id: 'a1', title: 'Behavioral Economics: The Nudge Theory', subject: 'Economics', level: 'Undergraduate', due: '2 days left', budget: 120, description: 'A concise analysis of how choice architecture can influence consumer decision-making. Include two real-world examples and supporting research.', postedBy: 'Maya R.', tag: 'Research paper', accent: 'lavender', created: Date.now() - 15000 },
  { id: 'a2', title: 'Designing a Sustainable Supply Chain', subject: 'Business', level: 'Graduate', due: '4 days left', budget: 180, description: 'Map a sustainable supply chain for a direct-to-consumer brand, with clear recommendations and a short implementation plan.', postedBy: 'Jordan K.', tag: 'Case study', accent: 'peach', created: Date.now() - 34000 },
  { id: 'a3', title: 'Neural Networks & Image Classification', subject: 'Computer science', level: 'Undergraduate', due: '3 days left', budget: 220, description: 'Explain a convolutional neural network pipeline for image classification, from preprocessing through model evaluation.', postedBy: 'Ethan W.', tag: 'Technical report', accent: 'mint', created: Date.now() - 52000 },
  { id: 'a4', title: 'Modernism in 20th-Century Poetry', subject: 'Literature', level: 'Undergraduate', due: '1 week left', budget: 95, description: 'Compare the use of imagery in two modernist poems and connect the work to its historical context.', postedBy: 'Leah P.', tag: 'Essay', accent: 'blue', created: Date.now() - 78000 },
  { id: 'a5', title: 'The Future of Renewable Energy', subject: 'Environmental science', level: 'Graduate', due: '5 days left', budget: 160, description: 'Review emerging renewable technologies and evaluate the policy and infrastructure needed to scale them.', postedBy: 'Noah B.', tag: 'Research paper', accent: 'mint', created: Date.now() - 99000 },
  { id: 'a6', title: 'Consumer Behavior: A Brand Audit', subject: 'Marketing', level: 'Undergraduate', due: '6 days left', budget: 140, description: 'Audit a brand’s digital presence and apply consumer behavior frameworks to three opportunities for growth.', postedBy: 'Olivia D.', tag: 'Presentation', accent: 'lavender', created: Date.now() - 121000 },
];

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

let assignments = readStore('assignlyAssignments', starterAssignments);
let savedIds = readStore('assignlySaved', []);
let user = readStore('assignlyUser', { name: 'Alex Morgan', email: 'alex.morgan@email.com' });
let selectedSubject = 'All';
let searchQuery = '';
let marketplaceTab = 'All assignments';
let mobileNavOpen = false;
let toastTimer;

const subjects = ['All', 'Business', 'Computer science', 'Economics', 'Literature', 'Marketing', 'Environmental science'];
const route = () => {
  const path = location.hash.replace(/^#\/?/, '').split(/[?#]/)[0];
  return path || 'home';
};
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
      <div class="header-actions">
        <a class="text-link" href="#/login">Log in</a>
        <a class="button button-dark button-small" href="#/signup">Get started <span>${icon('arrowUpRight', 15)}</span></a>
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
  return `<article class="assignment-card ${compact ? 'compact-card' : ''}">
    <div class="card-topline"><span class="assignment-kind ${item.accent}">${item.tag}</span>
      <button class="icon-button favorite-button ${saved ? 'is-saved' : ''}" data-action="save" data-id="${item.id}" aria-label="${saved ? 'Remove saved assignment' : 'Save assignment'}">${icon('heart', 18)}</button></div>
    <div class="subject-label">${item.subject} <span>·</span> ${item.level}</div>
    <h3>${escapeHtml(item.title)}</h3>
    <p class="assignment-description">${escapeHtml(item.description)}</p>
    <div class="card-meta"><span>${icon('clock', 15)} ${item.due}</span><span>${avatar(item.postedBy)} ${item.postedBy}</span></div>
    <div class="card-bottom"><div><small>Student budget</small><strong>$${Number(item.budget).toLocaleString()}</strong></div><button class="button button-outline button-apply" data-action="apply" data-id="${item.id}">View brief ${icon('arrowUpRight', 15)}</button></div>
  </article>`;
}

function homePage() {
  const featured = assignments.slice(0, 3);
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
            <div class="preview-job"><span class="mini-art mini-lavender">${icon('file', 21)}</span><span class="preview-job-title"><strong>Research paper</strong><small>Behavioral Economics</small></span><strong class="preview-price">$120</strong></div>
            <div class="preview-job"><span class="mini-art mini-peach">${icon('spark', 21)}</span><span class="preview-job-title"><strong>Case study</strong><small>Sustainable Business</small></span><strong class="preview-price">$180</strong></div>
            <div class="preview-job"><span class="mini-art mini-mint">${icon('arrowUpRight', 21)}</span><span class="preview-job-title"><strong>Technical report</strong><small>Computer Science</small></span><strong class="preview-price">$220</strong></div>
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
      <section class="latest-section content-wrap"><div class="section-heading"><div><div class="eyebrow">A FEW GOOD PLACES TO START</div><h2>Fresh on the <span class="heading-accent">board.</span></h2></div><a class="arrow-link" href="#/marketplace">View all assignments ${icon('arrowUpRight', 17)}</a></div><div class="assignment-grid">${featured.map((item) => assignmentCard(item, true)).join('')}</div></section>
    </main>${footer()}`;
}

function marketplacePage() {
  let visible = assignments.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()) || item.subject.toLowerCase().includes(searchQuery.toLowerCase()) || item.description.toLowerCase().includes(searchQuery.toLowerCase()));
  if (selectedSubject !== 'All') visible = visible.filter((item) => item.subject === selectedSubject);
  if (marketplaceTab === 'Saved') visible = visible.filter((item) => savedIds.includes(item.id));
  if (marketplaceTab === 'My assignments') visible = visible.filter((item) => item.postedBy === user.name);
  return `${navbar('marketplace')}<main class="content-wrap page-main">
    <section class="page-heading marketplace-heading"><div><div class="eyebrow">THE ASSIGNLY MARKETPLACE</div><h1>Find your next <span class="heading-accent">good thing.</span></h1><p>Great work starts with a good match. Take a look around.</p></div><a href="#/upload" class="button button-dark">${icon('plus', 17)} Post an assignment</a></section>
    <section class="marketplace-toolbar"><label class="search-field">${icon('search', 19)}<input type="search" id="assignment-search" placeholder="Try a subject, skill, or keyword..." value="${escapeHtml(searchQuery)}" aria-label="Search assignments"/><kbd>⌘ K</kbd></label><button class="button button-soft filter-toggle" data-action="toggle-filters">${icon('filter', 17)} Filters</button></section>
    <div class="marketplace-tabs" role="tablist">${['All assignments', 'Saved', 'My assignments'].map((tab) => `<button role="tab" aria-selected="${marketplaceTab === tab}" class="market-tab ${marketplaceTab === tab ? 'selected' : ''}" data-action="market-tab" data-tab="${tab}">${tab}${tab === 'Saved' && savedIds.length ? `<span class="tab-count">${savedIds.length}</span>` : ''}</button>`).join('')}<span class="results-count">${visible.length} opportunities</span></div>
    <div class="marketplace-layout"><aside class="filter-sidebar"><div class="filter-title">Explore by subject <button class="clear-filters" data-action="clear-filters">Clear</button></div><div class="subject-filters">${subjects.map((subject) => `<button class="subject-filter ${selectedSubject === subject ? 'chosen' : ''}" data-action="subject" data-subject="${subject}"><span>${subject}</span>${subject === 'All' ? `<span class="subject-count">${assignments.length}</span>` : ''}</button>`).join('')}</div><div class="sidebar-note"><span class="sidebar-note-icon">${icon('spark', 19)}</span><strong>Have a good one?</strong><p>Share your assignment with a community ready to help.</p><a href="#/upload">Post an assignment ${icon('arrow', 14)}</a></div></aside>
      <section class="results-area"><div class="results-toolbar"><span>Showing <strong>${visible.length}</strong> thoughtful opportunities</span><label>Sort by <select id="sort-assignments" aria-label="Sort assignments"><option value="recent">Most recent</option><option value="budget">Highest budget</option></select></label></div>
      <div class="assignment-grid marketplace-grid">${visible.length ? visible.map((item) => assignmentCard(item)).join('') : `<div class="empty-state"><span class="empty-icon">${icon(marketplaceTab === 'Saved' ? 'heart' : 'search', 25)}</span><h3>${marketplaceTab === 'Saved' ? 'Nothing saved just yet.' : 'No matches this time.'}</h3><p>${marketplaceTab === 'Saved' ? 'Tap the heart on an assignment to keep it close.' : 'Try a different search or clear your filters to see more.'}</p><button class="button button-outline" data-action="clear-filters">Show all assignments</button></div>`}</div></section></div></main>${footer()}`;
}

function authPage(mode) {
  const signup = mode === 'signup';
  return `<main class="auth-layout"><section class="auth-panel"><a class="brand auth-brand" href="#/home"><span class="brand-mark">a<span>.</span></span><span class="brand-name">ASSIGNLY</span></a><div class="auth-content"><div class="eyebrow">${signup ? 'A GOOD PLACE TO BEGIN' : 'GOOD TO HAVE YOU BACK'}</div><h1>${signup ? 'Make room for<br/><span class="heading-accent">what’s next.</span>' : 'Welcome<br/><span class="heading-accent">back.</span>'}</h1><p>${signup ? 'Find your people, find your focus, and make something good happen.' : 'Your next big idea is right where you left it.'}</p>
    <form id="auth-form" class="auth-form">${signup ? `<label>Your name<input name="name" type="text" placeholder="e.g. Alex Morgan" autocomplete="name" required/></label>` : ''}<label>Email address<input name="email" type="email" placeholder="you@college.edu" autocomplete="email" required/></label><label>Password<input name="password" type="password" placeholder="At least 8 characters" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="8" required/></label>${signup ? `<label class="checkbox-label"><input type="checkbox" required/><span>I'm happy to receive helpful updates from ASSIGNLY.</span></label>` : `<div class="form-utility"><label class="checkbox-label"><input type="checkbox"/><span>Remember me</span></label><a href="#/login" data-action="forgot-password">Forgot password?</a></div>`}<button class="button button-dark button-large auth-submit" type="submit">${signup ? 'Create your account' : 'Log in'} ${icon('arrowUpRight', 17)}</button><div class="auth-divider"><span></span> OR CONTINUE WITH <span></span></div><button type="button" class="social-button" data-action="social-login"><span class="google-g">G</span> Continue with Google</button></form>
    <p class="auth-switch">${signup ? 'Already part of the crew?' : 'New around here?'} <a href="#/${signup ? 'login' : 'signup'}">${signup ? 'Log in' : 'Create an account'}</a></p><p class="auth-terms">By continuing, you agree to our <a href="#/home">Terms</a> and <a href="#/home">Privacy Policy</a>.</p></div><a class="auth-back" href="#/home">← Back to ASSIGNLY</a></section>
    <aside class="auth-visual"><div class="auth-orb"></div><div class="auth-visual-copy"><span class="eyebrow">GOOD WORK, GOOD PEOPLE</span><h2>Make space<br/>for a little <i>more.</i></h2><p>Not everything has to be figured out alone.</p><div class="auth-quote"><div class="quote-stars">★★★★★</div><p>“I found the right help and a community that genuinely wants me to do well.”</p><div class="quote-person">${avatar('Maya R.')}<span><strong>Maya R.</strong><small>ASSIGNLY member</small></span></div></div></div><div class="auth-decoration">a<span>.</span></div><div class="auth-visual-footer">A LITTLE HELP GOES A LONG WAY.</div></aside></main>`;
}

function uploadPage() {
  return `${navbar('')}<main class="content-wrap page-main narrow-main"><a class="back-link" href="#/marketplace">← Back to marketplace</a><section class="page-heading upload-heading"><div><div class="eyebrow">SHARE WHAT YOU’RE WORKING ON</div><h1>Post an <span class="heading-accent">assignment.</span></h1><p>Tell the community a little about what you need. A good match is just around the corner.</p></div></section>
    <form id="upload-form" class="upload-form"><div class="form-section-title"><span>01</span><div><h2>The essentials</h2><p>Start with the details that make a great first impression.</p></div></div>
      <label>Assignment title<input name="title" type="text" placeholder="e.g. Consumer behavior case study" required maxlength="100"/></label>
      <div class="form-row"><label>Subject<select name="subject" required><option value="">Choose a subject</option>${subjects.slice(1).map((subject) => `<option>${subject}</option>`).join('')}<option>Other</option></select></label><label>Academic level<select name="level" required><option value="">Choose a level</option><option>High school</option><option>Undergraduate</option><option>Graduate</option><option>Professional</option></select></label></div>
      <label>What do you need help with?<textarea name="description" placeholder="Share the goals, key requirements, or anything else that will help the right person understand your assignment." rows="5" required maxlength="600"></textarea><span class="field-hint">A few thoughtful details help you find a better match.</span></label>
      <div class="form-section-title form-section-spaced"><span>02</span><div><h2>Set the details</h2><p>Set a fair budget and let everyone know when it’s due.</p></div></div>
      <div class="form-row"><label>Student budget <span class="input-with-prefix"><span>$</span><input name="budget" type="number" min="1" max="10000" placeholder="e.g. 150" required/></span></label><label>When do you need it?<select name="due" required><option value="">Select a timeline</option><option>Tomorrow</option><option>2 days left</option><option>3 days left</option><option>4 days left</option><option>5 days left</option><option>1 week left</option><option>2 weeks left</option></select></label></div>
      <label>Assignment brief <span class="optional-label">Optional</span><span class="upload-dropzone"><input type="file" name="brief" accept=".pdf,.doc,.docx,.txt" data-action="file-upload" aria-label="Upload assignment brief"/><span class="upload-icon">${icon('upload', 21)}</span><strong>Drop a file here, or <u>browse</u></strong><small>PDF, DOC, or TXT · Up to 10 MB</small></span></label>
      <div class="upload-footer"><span>${icon('check', 16)} Your assignment will be shared with the ASSIGNLY community.</span><button class="button button-dark button-large" type="submit">Post assignment ${icon('arrowUpRight', 17)}</button></div></form></main>${footer()}`;
}

function dashboardPage() {
  const myAssignments = assignments.filter((item) => item.postedBy === user.name);
  const saved = assignments.filter((item) => savedIds.includes(item.id));
  return `${navbar('')}<main class="content-wrap page-main dashboard-main"><section class="dashboard-welcome"><div class="welcome-copy"><div class="eyebrow">YOUR ASSIGNLY SPACE</div><h1>Hey, ${escapeHtml(user.name.split(' ')[0])}. <span class="heading-accent">You’re right on track.</span></h1><p>A little progress is still progress. Here’s where you’re at.</p></div><div class="welcome-avatar">${initials(user.name)}</div></section>
    <section class="dashboard-stats"><article class="stat-card stat-mint"><span class="stat-icon">${icon('file', 21)}</span><span class="stat-label">Assignments posted</span><strong>${myAssignments.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Your ideas in motion</span></article><article class="stat-card stat-lavender"><span class="stat-icon">${icon('heart', 21)}</span><span class="stat-label">Saved opportunities</span><strong>${saved.length.toString().padStart(2, '0')}</strong><span class="stat-foot">Good things to come back to</span></article><article class="stat-card stat-peach"><span class="stat-icon">${icon('spark', 21)}</span><span class="stat-label">Community status</span><strong class="status-active">You’re in</strong><span class="stat-foot">Your next match is out there</span></article></section>
    <section class="dashboard-columns"><div class="dashboard-section"><div class="section-heading compact-heading"><div><div class="eyebrow">ON YOUR RADAR</div><h2>Saved for later</h2></div><a class="arrow-link" href="#/marketplace">Explore more ${icon('arrowUpRight', 16)}</a></div>${saved.length ? `<div class="assignment-grid dashboard-cards">${saved.slice(0, 2).map((item) => assignmentCard(item, true)).join('')}</div>` : `<div class="dashboard-empty"><span>${icon('heart', 20)}</span><div><strong>Nothing saved just yet.</strong><p>Keep an eye out for something that feels right.</p></div><a href="#/marketplace">Explore the marketplace ${icon('arrow', 14)}</a></div>`}</div>
      <aside class="dashboard-aside"><div class="aside-card"><div class="aside-card-icon">${icon('plus', 19)}</div><h3>Have a project in mind?</h3><p>Find the right person to help you bring it to life.</p><a class="button button-dark button-small" href="#/upload">Post an assignment ${icon('arrowUpRight', 14)}</a></div><div class="aside-help"><span>${icon('spark', 17)}</span><p>A great match starts with a clear brief. <a href="#/upload">Here’s a good place to start.</a></p></div></aside></section>
    <section class="your-posts"><div class="section-heading compact-heading"><div><div class="eyebrow">WHAT YOU’VE PUT OUT THERE</div><h2>Your assignments</h2></div><a href="#/upload" class="button button-outline button-small">${icon('plus', 15)} New assignment</a></div>${myAssignments.length ? `<div class="own-assignment-list">${myAssignments.map((item) => `<article class="own-assignment"><span class="mini-art mini-${item.accent}">${icon('file', 20)}</span><div><strong>${escapeHtml(item.title)}</strong><small>${item.subject} · ${item.due}</small></div><span class="own-budget">$${Number(item.budget).toLocaleString()}</span><span class="post-status"><i></i> OPEN</span></article>`).join('')}</div>` : `<div class="dashboard-empty post-empty"><span>${icon('file', 20)}</span><div><strong>Your first assignment is waiting.</strong><p>Share what you’re working on and let the community help.</p></div><a href="#/upload">Post an assignment ${icon('arrow', 14)}</a></div>`}</section></main>${footer()}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function render() {
  const current = route();
  const app = document.querySelector('#app');
  if (current === 'marketplace') app.innerHTML = marketplacePage();
  else if (current === 'login' || current === 'signup') app.innerHTML = authPage(current);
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
    render();
  } else if (action === 'toggle-filters') {
    document.querySelector('.filter-sidebar')?.classList.toggle('filters-open');
  } else if (action === 'apply') {
    const assignment = assignments.find((item) => item.id === id);
    if (assignment) showToast(`Brief opened: ${assignment.title}`);
  } else if (action === 'forgot-password') {
    event.preventDefault();
    showToast('Password reset is available once email services are connected.');
  } else if (action === 'social-login') {
    showToast('Google sign-in will be available once authentication is connected.');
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
    assignments.sort((first, second) => event.target.value === 'budget' ? second.budget - first.budget : second.created - first.created);
    saveStore('assignlyAssignments', assignments);
    render();
  } else if (event.target.dataset.action === 'file-upload') {
    const file = event.target.files[0];
    if (file && file.size > 10 * 1024 * 1024) {
      event.target.value = '';
      showToast('That file is over 10 MB. Please choose a smaller brief.');
    } else if (file) {
      event.target.closest('.upload-dropzone').querySelector('strong').textContent = file.name;
    }
  }
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'auth-form') {
    const values = new FormData(form);
    const password = String(values.get('password') || '');
    if (password.length < 8) {
      showToast('Please use a password with at least 8 characters.');
      return;
    }
    if (route() === 'signup') {
      const name = String(values.get('name') || '').trim();
      const email = String(values.get('email') || '').trim();
      if (!name || !email) return;
      user = { name, email };
      saveStore('assignlyUser', user);
      showToast(`Welcome to ASSIGNLY, ${name.split(' ')[0]}!`);
    } else {
      const email = String(values.get('email') || '').trim();
      if (user.email && email.toLowerCase() !== user.email.toLowerCase()) {
        showToast('This demo keeps one profile in your browser. Try your saved email or create a new account.');
        return;
      }
      showToast(`Welcome back, ${user.name.split(' ')[0]}!`);
    }
    navigate('dashboard');
  } else if (form.id === 'upload-form') {
    const values = new FormData(form);
    const title = String(values.get('title') || '').trim();
    const subject = String(values.get('subject') || '');
    const level = String(values.get('level') || '');
    const description = String(values.get('description') || '').trim();
    const budget = Number(values.get('budget'));
    const due = String(values.get('due') || '');
    if (!title || !subject || !level || !description || !Number.isFinite(budget) || budget <= 0 || !due) {
      showToast('Please fill in each required field with a valid budget.');
      return;
    }
    const item = { id: `a${Date.now()}`, title, subject, level, description, budget, due, postedBy: user.name, tag: 'New assignment', accent: ['lavender', 'mint', 'peach'][assignments.length % 3], created: Date.now() };
    assignments = [item, ...assignments];
    saveStore('assignlyAssignments', assignments);
    showToast('Your assignment is live in the marketplace.');
    navigate('dashboard');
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
render();
