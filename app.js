const RSS_URL = 'https://anchor.fm/s/f526e620/podcast/rss';

const episodeList = document.getElementById('episode-list');

// Theme toggle
const themeToggle = document.querySelector('.theme-toggle');
const storedTheme = localStorage.getItem('vita1001_theme');
if (storedTheme === 'dark') {
  document.body.setAttribute('data-theme', 'dark');
}
if (themeToggle) {
  const syncIcon = () => {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    themeToggle.textContent = isDark ? '☀️' : '🌙';
  };
  syncIcon();
  themeToggle.addEventListener('click', () => {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.body.removeAttribute('data-theme');
      localStorage.setItem('vita1001_theme', 'light');
    } else {
      document.body.setAttribute('data-theme', 'dark');
      localStorage.setItem('vita1001_theme', 'dark');
    }
    syncIcon();
  });
}

// Language toggle
const langToggle = document.querySelector('.lang-toggle');
const storedLang = localStorage.getItem('vita1001_lang');
if (storedLang === 'zh') {
  document.body.setAttribute('data-lang', 'zh');
}
if (langToggle) {
  const syncLang = () => {
    const isZh = document.body.getAttribute('data-lang') === 'zh';
    langToggle.textContent = isZh ? '中文 / EN' : 'EN / 中文';
  };
  syncLang();
  langToggle.addEventListener('click', () => {
    const isZh = document.body.getAttribute('data-lang') === 'zh';
    if (isZh) {
      document.body.removeAttribute('data-lang');
      localStorage.setItem('vita1001_lang', 'en');
    } else {
      document.body.setAttribute('data-lang', 'zh');
      localStorage.setItem('vita1001_lang', 'zh');
    }
    syncLang();
  });
}

const pad = n => String(n).padStart(2,'0');
const fmtDate = d => {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt)) return d;
  return dt.getFullYear() + '-' + pad(dt.getMonth()+1) + '-' + pad(dt.getDate());
};

function sanitize(html) {
  const t = document.createElement('template');
  t.innerHTML = html || '';
  t.content.querySelectorAll('script, iframe').forEach(el => el.remove());
  return (t.content.textContent || '').trim();
}

function parseRss(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const items = Array.from(doc.querySelectorAll('item'));
  return items.map((item, idx) => {
    const title = item.querySelector('title')?.textContent?.trim() || 'Episode ' + (idx+1);
    const link = item.querySelector('link')?.textContent?.trim() || '#';
    const pubDate = item.querySelector('pubDate')?.textContent?.trim() || '';
    const desc = item.querySelector('description')?.textContent || '';
    const encoded = item.querySelector('content\\:encoded')?.textContent || '';
    const enclosure = item.querySelector('enclosure')?.getAttribute('url') || '';
    const duration = item.querySelector('itunes\\:duration')?.textContent?.trim() || '';
    const series = item.querySelector('itunes\\:subtitle')?.textContent?.trim() || '';
    return {
      title,
      link,
      pubDate,
      desc: encoded || desc,
      enclosure,
      duration,
      series
    };
  });
}

function renderEpisodes(episodes) {
  episodeList.innerHTML = '';
  if (!episodes || !episodes.length) {
    const div = document.createElement('div');
    div.className = 'episode-card loading';
    div.textContent = 'No episodes found in RSS feed.';
    episodeList.appendChild(div);
    return;
  }
  episodes.slice(0, 9).forEach(ep => {
    const card = document.createElement('article');
    card.className = 'episode-card';

    const meta = document.createElement('div');
    meta.className = 'episode-meta';
    if (ep.pubDate) {
      const dateSpan = document.createElement('span');
      dateSpan.textContent = fmtDate(ep.pubDate);
      meta.appendChild(dateSpan);
    }
    if (ep.series) {
      const tag = document.createElement('span');
      tag.className = 'episode-tag';
      tag.textContent = ep.series;
      meta.appendChild(tag);
    }
    if (ep.duration) {
      const dur = document.createElement('span');
      dur.className = 'episode-duration-pill';
      dur.textContent = ep.duration;
      meta.appendChild(dur);
    }

    const title = document.createElement('div');
    title.className = 'episode-title';
    title.textContent = ep.title;

    const desc = document.createElement('div');
    desc.className = 'episode-desc';
    const clean = sanitize(ep.desc);
    desc.textContent = clean.length > 160 ? clean.slice(0, 160) + '…' : clean;

    const actions = document.createElement('div');
    actions.className = 'episode-actions';

    const notesLink = document.createElement('a');
    notesLink.href = ep.link || '#';
    notesLink.target = '_blank';
    notesLink.rel = 'noopener';
    notesLink.textContent = 'Show notes ↗';
    actions.appendChild(notesLink);

    if (ep.enclosure) {
      const audioLink = document.createElement('a');
      audioLink.href = ep.enclosure;
      audioLink.target = '_blank';
      audioLink.rel = 'noopener';
      audioLink.textContent = 'Direct audio';
      actions.appendChild(audioLink);
    }

    card.appendChild(meta);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(actions);

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'episode-play-overlay';
    playBtn.textContent = '▶ Play';
    playBtn.addEventListener('click', (evt) => {
      evt.stopPropagation();
      const targetUrl = ep.enclosure || ep.link;
      if (targetUrl) window.open(targetUrl, '_blank');
    });
    card.appendChild(playBtn);

    if (ep.link) {
      card.addEventListener('click', (evt) => {
        const t = evt.target;
        if (t.tagName.toLowerCase() === 'a' || t.closest('a')) return;
        window.open(ep.link, '_blank');
      });
    }

    episodeList.appendChild(card);
  });
}

const PROXIES = [
  url => url,
  url => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
  url => 'https://r.jina.ai/http/' + url.replace(/^https?:\/\//, '')
];

async function fetchWithProxies(url) {
  let lastErr;
  for (const make of PROXIES) {
    try {
      const res = await fetch(make(url));
      if (res.ok) return await res.text();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Failed to fetch RSS');
}

(async () => {
  try {
    const xml = await fetchWithProxies(RSS_URL);
    const eps = parseRss(xml);
    renderEpisodes(eps);
  } catch (e) {
    console.error(e);
    episodeList.innerHTML = '<div class="episode-card loading">Could not load episodes from RSS at this time.</div>';
  }
})();

// Subscribe form - submit via fetch + inline status message
const subscribeForm = document.querySelector('.subscribe-form');
if (subscribeForm) {
  const statusEl = document.createElement('p');
  statusEl.className = 'subscribe-status';
  subscribeForm.appendChild(statusEl);

  const setStatus = (enText, zhText, mode) => {
    const isZh = document.body.getAttribute('data-lang') === 'zh';
    statusEl.textContent = isZh ? zhText : enText;
    statusEl.classList.remove('ok','error');
    if (mode) statusEl.classList.add(mode);
  };

  subscribeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = subscribeForm.querySelector('input[type="email"]');
    if (!emailInput || !emailInput.value.trim()) {
      setStatus('Please enter a valid email address.', '请输入有效的邮箱地址。', 'error');
      emailInput && emailInput.focus();
      return;
    }
    setStatus('Submitting…', '正在提交…', null);

    try {
      const formData = new FormData(subscribeForm);
      const res = await fetch(subscribeForm.action, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' }
      });

      if (res.ok) {
        subscribeForm.reset();
        setStatus('Thanks for joining the VITA1001 community!', '感谢加入 VITA1001 社群！', 'ok');
      } else {
        setStatus('Something went wrong. Please try again later.', '提交出错，请稍后重试。', 'error');
      }
    } catch (err) {
      console.error(err);
      setStatus('Network error. Please try again later.', '网络错误，请稍后重试。', 'error');
    }
  });
}

// Scroll header behavior: transparent at top, solid on scroll
const updateScrolled = () => {
  if (window.scrollY > 10) {
    document.body.classList.add('scrolled');
  } else {
    document.body.classList.remove('scrolled');
  }
};
updateScrolled();
window.addEventListener('scroll', updateScrolled);
