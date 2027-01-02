const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
// 움직임을 줄인 PC에서도 방문자가 단추로 켤 수 있다
const calm = { get matches() { return lessMotion.matches && !document.documentElement.classList.contains('motion-on'); } };

// 시계
const clock = $('.bar-time');
const tick = () => {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(now);
};
tick();
setInterval(tick, 10000);

// 도면이 왼쪽부터 드러난다
if (!calm.matches && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  // 가려 둔 그림은 브라우저가 늦게 받으므로, 가까워지면 먼저 받는다
  const near = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    $('img', e.target).loading = 'eager';
    near.unobserve(e.target);
  }), { rootMargin: '900px 0px' });
  $$('.dark .fig').forEach(f => { f.classList.add('draw'); io.observe(f); near.observe(f); });
}

// 도면 옆으로 넘기기
$$('.strip').forEach(box => {
  const track = $('.track', box), cards = $$('.fig', track), [prev, next] = $$('.strip-nav button', box);
  const end = () => track.scrollWidth - track.clientWidth;
  const stop = c => Math.min(c.offsetLeft - cards[0].offsetLeft, end());
  const mark = () => {
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft > end() - 4;
  };
  $('.strip-nav', box).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const x = track.scrollLeft, stops = cards.map(stop);
    const to = b === next ? stops.find(s => s > x + 4) : stops.filter(s => s < x - 4).pop();
    if (to !== undefined) track.scrollTo({ left: to, behavior: calm.matches ? 'auto' : 'smooth' });
  });
  const tabs = $$('.thumbs button', box);
  tabs.forEach((b, i) => b.addEventListener('click', () => track.scrollTo({ left: stop(cards[i]), behavior: calm.matches ? 'auto' : 'smooth' })));
  const tab = () => {
    const at = cards.reduce((a, c, i) => Math.abs(stop(c) - track.scrollLeft) < Math.abs(stop(cards[a]) - track.scrollLeft) ? i : a, 0);
    tabs.forEach((b, i) => i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  };
  if (tabs.length) track.addEventListener('scroll', tab, { passive: true });
  track.addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
});

// 파일 창 분류
const filters = $('.filters');
if (filters) {
  const items = $$('.grid li');
  filters.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('button', filters).forEach(x => x.setAttribute('aria-pressed', x === b));
    items.forEach(li => { li.hidden = b.dataset.f !== 'all' && li.dataset.c !== b.dataset.f; });
    $('.win-foot').textContent = `${items.filter(li => !li.hidden).length}개 항목`;
    $('.grid').scrollTop = 0;
  });
}

// 크게 보기. 확대해도 원본보다 크게 늘리지 않는다
const zoom = $('#zoom'), pane = $('.zoom-body'), pic = new Image(), sizeBtn = $('.size', zoom);
pane.append(pic);
const real = () => pic.naturalWidth / Math.min(2, Math.max(1, devicePixelRatio));
function setBig(big, fx = .5, fy = .5) {
  zoom.classList.toggle('big', big);
  pic.style.width = big ? `${real()}px` : '';
  pic.style.maxWidth = big ? 'none' : `min(100%, ${real()}px)`;
  sizeBtn.textContent = big ? '화면에 맞춤' : '확대';
  sizeBtn.setAttribute('aria-pressed', big);
  if (big) pane.scrollTo(pane.scrollWidth * fx - pane.clientWidth / 2, pane.scrollHeight * fy - pane.clientHeight / 2);
}
pic.addEventListener('load', () => {
  setBig(false);
  sizeBtn.hidden = pic.clientWidth > real() - 8;
});
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-zoom]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  pic.src = a.href;
  pic.alt = $('img', a).alt || a.dataset.zoom;
  zoom.classList.toggle('on-dark', ['도면', '연출'].includes($('img', a).dataset.k));
  $('strong', zoom).textContent = a.dataset.zoom;
  zoom.showModal();
  if (pic.complete && pic.naturalWidth) pic.dispatchEvent(new Event('load'));
});
const flip = (fx, fy) => { if (!sizeBtn.hidden) setBig(!zoom.classList.contains('big'), fx, fy); };
sizeBtn.addEventListener('click', () => flip());
$('.close', zoom).addEventListener('click', () => zoom.close());
let drag = null;
pane.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, l: pane.scrollLeft, t: pane.scrollTop, mouse: e.pointerType === 'mouse' }; });
pane.addEventListener('pointermove', e => {
  if (!drag?.mouse || !e.buttons) return;
  pane.scrollLeft = drag.l - e.clientX + drag.x;
  pane.scrollTop = drag.t - e.clientY + drag.y;
});
pic.addEventListener('dragstart', e => e.preventDefault());
pane.addEventListener('click', e => {
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) return; // 끌어서 옮긴 것
  const r = pic.getBoundingClientRect(), at = (v, a, n) => Math.min(1, Math.max(0, (v - a) / n));
  flip(at(e.clientX, r.left, r.width), at(e.clientY, r.top, r.height));
});

// 메뉴 막대의 지금 구간, 독의 현재 위치
const secs = $$('main > section[aria-labelledby]:not(.powers)').map(s => [s, $('h2', s).textContent]);
const dock = $$('.dock a').map(a => [a, $(a.hash)]), now = $('.bar-now');
let wait = false;
function scrolled() {
  wait = false;
  const line = innerHeight * .45, above = s => s.getBoundingClientRect().top < line;
  now.textContent = secs.filter(([s]) => above(s)).at(-1)?.[1] ?? '';
  const bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const cur = bottom ? dock.at(-1) : dock.filter(([, s]) => above(s)).at(-1) || dock[0];
  dock.forEach(([a]) => a === cur[0] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', () => { if (!wait) { wait = true; requestAnimationFrame(scrolled); } }, { passive: true });
scrolled();

// ---------- 돌려 보는 3D: 연속 그림 48장을 캔버스에 바꿔 그린다
const TURN = 1; // 오른쪽으로 끌 때 그림 번호가 늘면 1, 반대로 도는 것 같으면 -1
class Spin {
  constructor(box) {
    this.box = box;
    this.stage = $('.spin-stage', box);
    this.img = $('img', box);
    this.hint = $('.spin-hint', box);
    this.cv = document.createElement('canvas');
    this.cv.setAttribute('aria-hidden', 'true');
    this.stage.append(this.cv);
    this.pos = 0;
    this.v = 0;
    this.job = 0; // 장비를 바꾸면 앞 장비의 늦은 그림을 버린다
    this.data = { ...box.dataset };
    $$('.spin-ui button', box).forEach(b => b.addEventListener('click', () => this.go(+b.dataset.by)));
    this.stage.addEventListener('keydown', e => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!by || !this.frames) return;
      e.preventDefault();
      this.halt();
      this.held = true;
      this.draw(this.pos + by);
    });
    this.stage.addEventListener('pointerdown', e => {
      if (!this.frames || e.button) return;
      this.halt();
      this.grab = { x: e.clientX, pos: this.pos, t: e.timeStamp, last: e.clientX };
      this.stage.setPointerCapture(e.pointerId);
      this.box.classList.add('grab');
    });
    this.stage.addEventListener('pointermove', e => {
      const g = this.grab;
      if (!g || (!g.on && Math.abs(e.clientX - g.x) < 6)) return; // 살짝 흔들린 것은 돌리지 않는다
      if (!g.on) { this.held = g.on = true; g.x = g.last = e.clientX; }
      const per = this.n / (this.stage.clientWidth * 1.15); // 무대 폭보다 조금 더 끌면 한 바퀴
      this.draw(g.pos + (e.clientX - g.x) * per * TURN);
      const dt = Math.max(1, e.timeStamp - g.t);
      this.v = Math.max(-.04, Math.min(.04, .6 * this.v + .4 * ((e.clientX - g.last) * per * TURN / dt)));
      g.last = e.clientX;
      g.t = e.timeStamp;
    });
    const drop = e => {
      if (!this.grab) return;
      const still = !this.grab.on || e.type === 'pointercancel' || e.timeStamp - this.grab.t > 80;
      this.grab = null;
      this.box.classList.remove('grab');
      if (still || calm.matches) this.v = 0;
      this.glide();
    };
    this.stage.addEventListener('pointerup', drop);
    this.stage.addEventListener('pointercancel', drop);
    // 가까워지면 받고, 화면에 들어오면 한 바퀴 보여 준다
    new IntersectionObserver(([e]) => { if (e.isIntersecting) this.load(); }, { rootMargin: '500px 0px' }).observe(box);
    new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      if (this.seen) { this.load(); this.show(); } else this.halt();
    }, { threshold: .4 }).observe(this.stage);
  }
  get n() { return +this.data.n; }
  use(d) {
    this.halt();
    this.job++;
    this.data = { ...d };
    this.frames = null;
    this.loading = this.shown = this.held = false;
    this.pos = 0;
    this.box.classList.remove('ready');
    this.box.classList.toggle('one', this.n < 2);
    this.box.style.setProperty('--w', `${d.w / 2}px`);
    this.box.style.setProperty('--r', d.w / d.h);
    this.img.width = d.w;
    this.img.height = d.h;
    this.img.src = `${d.base}/${this.lite ? 's/' : ''}00.webp`;
    this.img.alt = `${d.name} 3D 모델`;
    this.load();
  }
  async load() {
    if (this.loading || this.n < 2) return;
    this.loading = true;
    const job = this.job, need = this.stage.clientWidth * Math.min(2, devicePixelRatio);
    const dir = `${this.data.base}/${need <= 705 || this.lite ? 's/' : ''}`;
    this.hint.textContent = '돌려 볼 그림을 받는 중';
    try {
      const frames = await Promise.all(Array.from({ length: this.n }, async (_, i) => {
        const im = new Image();
        im.src = `${dir}${String(i).padStart(2, '0')}.webp`;
        await im.decode();
        return im;
      }));
      if (job !== this.job) return;
      this.frames = frames;
    } catch {
      if (job === this.job) {
        this.loading = false; // 다시 화면에 들어오면 한 번 더 받는다
        this.hint.textContent = '회전 그림을 받지 못했습니다';
      }
      return;
    }
    this.cv.width = this.frames[0].naturalWidth;
    this.cv.height = this.frames[0].naturalHeight;
    this.draw(0);
    this.box.classList.add('ready');
    this.hint.textContent = '끌어서 돌려 보세요';
    this.stage.tabIndex = 0;
    this.stage.setAttribute('role', 'slider');
    this.stage.setAttribute('aria-label', `${this.data.name} 돌려 보기`);
    this.stage.setAttribute('aria-valuemin', 0);
    this.stage.setAttribute('aria-valuemax', 359);
    this.show();
  }
  draw(pos) {
    this.pos = ((pos % this.n) + this.n) % this.n;
    const i = Math.round(this.pos) % this.n;
    if (i === this.at && this.cv.dataset.job == this.job) return;
    this.at = i;
    this.cv.dataset.job = this.job;
    const c = this.cv.getContext('2d');
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.drawImage(this.frames[i], 0, 0);
    const deg = Math.round(i * 360 / this.n);
    this.stage.setAttribute('aria-valuenow', deg);
    this.stage.setAttribute('aria-valuetext', `${deg}도`);
  }
  halt() {
    cancelAnimationFrame(this.raf);
    this.v = 0;
  }
  glide() {
    let t0 = performance.now();
    const step = t => {
      const dt = Math.min(40, Math.max(0, t - t0));
      t0 = t;
      this.draw(this.pos + this.v * dt);
      this.v *= Math.exp(-dt / 420);
      if (Math.abs(this.v) > .0015) this.raf = requestAnimationFrame(step); else this.halt();
    };
    if (this.v) this.raf = requestAnimationFrame(step);
  }
  ease(by, ms) {
    this.halt();
    const from = this.pos, t0 = performance.now();
    const step = t => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      this.draw(from + by * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
      if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  go(by) {
    if (!this.frames) return;
    this.held = true;
    if (calm.matches) { this.halt(); this.draw(this.pos + by); } else this.ease(by, 500);
  }
  follow() {
    if (!this.frames || !this.shown || this.held || this.grab || this.lite || calm.matches) return;
    const r = this.stage.getBoundingClientRect(), k = (innerHeight - r.top) / (innerHeight + r.height);
    if (k > 0 && k < 1) this.draw((k - .5) * this.n);
  }
  show() {
    if (!this.frames || !this.seen || this.shown || calm.matches || this.grab) return;
    this.shown = true;
    if (this.box.closest('#machines')) return this.follow(); // 본문 무대는 스크롤을 따라 돈다
    this.ease(this.n, 7000);
  }
}
const spins = new Map($$('.spin').map(b => [b, new Spin(b)]));

// 장비 목록: 무대의 장비를 바꾼다. 작업 파일에서는 창으로 연다
const pick = $('.picker'), stageBox = $('#machines .spin'), turn = $('#turn');
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-spin]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (a.closest('.picker')) {
    $$('a', pick).forEach(x => x === a ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
    $('.stage-name').textContent = a.dataset.name;
    $('.stage-desc').textContent = a.dataset.desc;
    spins.get(stageBox).use(a.dataset);
    const r = stageBox.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * .6) stageBox.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  } else {
    $('strong', turn).textContent = a.dataset.name;
    $('.turn-desc').textContent = a.dataset.desc;
    turn.showModal();
    spins.get($('.spin', turn)).use(a.dataset);
  }
});
if (turn) {
  $('.close', turn).addEventListener('click', () => turn.close());
  turn.addEventListener('close', () => spins.get($('.spin', turn)).halt());
}

// ---------- 조립 영상: 보일 때만 재생하고, 멈춤을 누르면 다시 누를 때까지 멈춘다
$$('.clip').forEach(box => {
  const v = $('video', box), b = $('button', box);
  let off = calm.matches;
  v.controls = false;
  const label = () => {
    b.textContent = v.paused ? '재생' : '멈춤';
    b.setAttribute('aria-label', `${box.dataset.name} ${b.textContent}`);
  };
  v.addEventListener('play', label);
  v.addEventListener('pause', label);
  b.addEventListener('click', () => {
    off = !v.paused;
    if (off) v.pause(); else v.play().catch(() => {});
  });
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) v.pause();
    else if (!off) v.play().catch(() => {});
  }, { threshold: .4 }).observe(v);
  label();
});

// ---------- 설계 도우미 장면: 문장이 입력되면 그 조건만큼 부품이 만들어진다
const demo = $('.demo');
if (demo) {
  const say = $$('.ask > span', demo), again = $('.again', demo), full = say.map(s => s.textContent);
  const rest = ms => new Promise(r => setTimeout(r, ms));
  let run = 0;
  const stage = n => { for (let i = 1; i <= 5; i++) demo.classList.toggle(`s${i}`, i <= n); };
  const type = (el, text, n) => {
    const off = document.createElement('span');
    off.className = 'off';
    off.textContent = text.slice(n);
    el.replaceChildren(text.slice(0, n), off);
  };
  const done = () => { say.forEach((s, i) => { s.textContent = full[i]; }); stage(5); };
  async function play() {
    const me = ++run;
    again.textContent = '끝까지 건너뛰기';
    stage(0);
    say.forEach((s, i) => type(s, full[i], 0));
    for (let i = 0; i < say.length; i++) {
      for (let n = 1; n <= full[i].length; n++) {
        await rest(34);
        if (me !== run) return;
        type(say[i], full[i], n);
      }
      say[i].textContent = full[i];
      stage(i + 1);
      await rest(1000);
      if (me !== run) return;
    }
    done();
    run = 0;
    again.textContent = '다시 보기';
  }
  again.addEventListener('click', () => {
    if (run) { run = 0; done(); again.textContent = '다시 보기'; } else play();
  });
  if (!calm.matches) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); play(); } }, { threshold: .45 });
    io.observe(demo);
  }
}

// ---------- 고객·사업 관계도: 고르면 그 상대와 잇는 선이 진해진다
$$('.hub,.team').forEach(hub => {
  const who = $$('li', hub).filter(li => $('button', li)), wires = $$('path', hub);
  const choose = n => who.forEach((li, i) => {
    li.classList.toggle('on', i === n);
    wires[i].classList.toggle('on', i === n);
    $('button', li).setAttribute('aria-pressed', i === n);
  });
  who.forEach((li, i) => li.addEventListener('click', () => choose(li.classList.contains('on') ? -1 : i)));
});

// ---------- 스크롤 효과: 나타나기, 숫자 세기, 첫 화면과 큰 그림의 깊이, 읽은 만큼 차는 선
{
  const root = document.documentElement;
  if ('IntersectionObserver' in window) {
    const pickThese = '.head,.power,.nums li,.case,.abil li,.team li,.rules li,.made>h3,.made li,.hub li,.won,.audit-h,.qa-n,.qa-q,.qa-a,.deal>article,.ember-t,.ember-p,.ship>h3,.ship-row,.cad-h,.can li,.study,.small-h,.part-h,.appr-p,.jump,.strip,.stage,.picker,.about-pic,.about-t>*,.photos .fig,.show .fig,.docs .fig,.origin .fig,.clip-row,.step,.years li,.facts>div,.contact h2,.contact li';
    const all = $$(pickThese).filter(el => !el.classList.contains('draw') && !el.parentElement.closest(pickThese));
    const seen = new IntersectionObserver(list => list.forEach(e => {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return; // 지나친 것은 바로 보인다
      const el = e.target;
      seen.unobserve(el);
      el.classList.add('in');
      setTimeout(() => el.classList.remove('rv', 'in'), 1500); // 끝나면 원래 모양으로
      const b = el.matches('.nums li') && $('b', el);
      if (b && !calm.matches) count(b);
    }), { rootMargin: '0px 0px -9% 0px' });
    all.forEach(el => {
      const same = [...el.parentElement.children].filter(x => all.includes(x));
      el.style.setProperty('--d', `${Math.min(same.indexOf(el) % 4, 3) * 80}ms`);
      el.classList.add('rv');
      seen.observe(el);
    });
    // 키보드로 먼저 닿으면 바로 보인다
    document.addEventListener('focusin', e => e.target.closest?.('.rv')?.classList.add('in'));
  }
  const count = b => {
    const text = b.textContent, to = parseInt(text), tail = text.replace(/^\d+/, ''), t0 = performance.now();
    if (!(to > 1)) return;
    const step = t => {
      const k = Math.min(1, Math.max(0, (t - t0) / 1100));
      b.textContent = k < 1 ? Math.round(to * (1 - (1 - k) ** 3)) + tail : text;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const intro = $('.intro'), bleed = $('.fig.bleed'), stageSpin = stageBox && spins.get(stageBox);
  let busy = false;
  const move = () => {
    busy = false;
    root.style.setProperty('--read', Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)));
    const off = calm.matches;
    if (intro && scrollY < intro.offsetHeight) intro.style.setProperty('--up', off ? 0 : scrollY / intro.offsetHeight);
    if (bleed) {
      const r = bleed.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) bleed.style.setProperty('--grow', off ? 1 : Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .75))));
    }
    stageSpin?.follow();
  };
  addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(move); } }, { passive: true });
  addEventListener('resize', move);
  move();
  // 윈도우나 휴대폰에서 움직임을 줄여 둔 방문자에게만 보이는 단추
  const sw = $('.motion');
  const label = () => {
    sw.hidden = !lessMotion.matches;
    sw.textContent = calm.matches ? '움직임 켜기' : '움직임 끄기';
  };
  sw.addEventListener('click', () => {
    const to = calm.matches ? 'on' : 'off';
    try { localStorage.motion = to; } catch {}
    const u = new URL(location.href);
    u.searchParams.set('motion', to);
    u.hash = '';
    location.replace(u); // 장면을 처음부터 다시 짠다
  });
  lessMotion.addEventListener('change', label);
  label();
}

// ---------- 장면: 화면을 붙잡아 두고 스크롤만큼 장면을 바꾼다. 움직임을 줄인 방문자에게는 만들지 않는다
if (!calm.matches && innerHeight > 520) {
  const root = document.documentElement, wide = innerWidth > 900;
  root.classList.add('go');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const part = (p, a, b) => clamp((p - a) / (b - a));
  const inOut = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
  const jobs = [];
  // 요소를 긴 상자에 넣고 붙인다. len은 화면 높이의 몇 배 동안 붙들지
  const pin = (el, len, run) => {
    const box = document.createElement('div');
    box.className = 'pinbox';
    el.before(box);
    box.append(el);
    el.classList.add('pinned');
    const fit = () => { box.style.height = `${el.offsetHeight + innerHeight * len}px`; };
    fit();
    new ResizeObserver(fit).observe(el);
    addEventListener('resize', fit);
    const top = () => parseFloat(getComputedStyle(el).top) || 0;
    jobs.push(() => {
      const r = box.getBoundingClientRect();
      if (r.bottom < -innerHeight || r.top > innerHeight * 2) return;
      run(clamp((top() - r.top) / (r.height - el.offsetHeight)), r);
    });
    return { box, at: p => box.getBoundingClientRect().top + scrollY - top() + p * (box.offsetHeight - el.offsetHeight) };
  };

  // 1. 첫 화면: 문구가 양쪽으로 날아가고 광학선별기 속으로 빨려 들어간다
  const intro = $('.intro');
  if (intro && wide) {
    const hole = document.createElement('i');
    hole.className = 'hole';
    intro.append(hole);
    const lines = $$('.ln', intro);
    const first = pin(intro, 2.15, q => {
      const p = clamp(q * 2.15 / 1.15); // 남은 한 화면은 소개 칸이 위로 올라오는 자리
      const z = part(p, .08, 1) ** 2;
      intro.style.setProperty('--z', 1 + z * 5);
      lines.forEach((l, i) => {
        const k = part(p, .04 + i * .07, .42 + i * .07) ** 2;
        l.style.transform = `translateX(${(i % 2 ? 1 : -1) * k * 115}vw) skewX(${(i % 2 ? -1 : 1) * k * 24}deg)`;
      });
      intro.style.setProperty('--out', 1 - part(p, .05, .25));
      hole.style.transform = `translate(-50%,-50%) scale(${part(p, .62, .98) ** 2})`;
    });
    first.box.classList.add('under');
  }

  // 2. 강점: 한 장씩 전체 화면으로 바뀐다
  const powers = $('.powers');
  if (powers) {
    const cards = $$('.power', powers), last = cards.length - 1;
    const dots = document.createElement('p');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = cards.map(() => '<i></i>').join('');
    powers.append(dots);
    const hold = pin(powers, 2.6, p => {
      const x = p * (last + .5) - .25; // 앞뒤로 잠깐 머문다
      cards.forEach((c, i) => {
        const come = i ? inOut(part(x, i - .75, i - .2)) : 1, gone = i < last ? inOut(part(x, i + .25, i + .8)) : 0;
        c.style.clipPath = i ? (i % 2 ? `inset(0 0 0 ${(1 - come) * 100}%)` : `inset(${(1 - come) * 100}% 0 0 0)`) : '';
        c.style.visibility = come && gone < 1 ? '' : 'hidden';
        c.style.setProperty('--in', come);
        c.style.setProperty('--gone', gone);
      });
      const now = clamp(Math.round(x + .02), 0, last);
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === now));
      dots.classList.toggle('dark-on', now > 0);
    });
    powers.addEventListener('focusin', e => {
      const i = cards.indexOf(e.target.closest('.power'));
      if (i >= 0 && e.target.matches(':focus-visible')) scrollTo({ top: hold.at((i + .25) / (last + .5)), behavior: 'instant' });
    });
  }

  // 3. 옆으로 달리는 구간: 아래로 내리면 그림 줄이 옆으로 지나간다
  $$('.strip.lines, #plant .strip').forEach(box => {
    const track = $('.track', box);
    const far = () => Math.max(0, track.scrollWidth - track.clientWidth);
    track.classList.add('run');
    const soon = new IntersectionObserver(([e]) => { if (e.isIntersecting) { soon.disconnect(); $$('img', track).forEach(i => { i.loading = 'eager'; }); } }, { rootMargin: '1800px 0px' });
    soon.observe(box);
    pin(box, clamp(far() / innerHeight, .8, 3), p => {
      const x = far() * part(p, .04, .96);
      if (Math.abs(x - (box.was ?? -1)) > .5) track.scrollLeft = box.was = x;
    });
  });

  // 4. 장비 무대: 붙잡힌 채 돌면서 다음 장비로 바뀐다
  const stage = $('#machines .stage'), sp = stageBox && spins.get(stageBox);
  if (stage && sp && pick) {
    const links = $$('a', pick).slice(0, wide ? 8 : 6);
    const tag = document.createElement('p');
    tag.className = 'reel';
    tag.setAttribute('aria-hidden', 'true');
    $('.stage-text', stage).prepend(tag);
    const ghost = document.createElement('b');
    ghost.className = 'ghost';
    ghost.setAttribute('aria-hidden', 'true');
    stage.prepend(ghost);
    let at = 0, own = false, dir = 1;
    sp.lite = true;
    // 첫 그림은 모두 미리 받아 이름과 함께 바뀌게 한다
    const stills = [];
    const soon = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      soon.disconnect();
      links.forEach(l => { const im = new Image(); im.src = `${l.dataset.base}/s/00.webp`; stills.push(im); });
      sp.load();
    }, { rootMargin: '2200px 0px' });
    soon.observe(stage);
    const sign = i => {
      tag.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> / ${String(links.length).padStart(2, '0')}`;
      ghost.textContent = links[i].dataset.name;
    };
    sign(0);
    const ahead = i => links[i] && Array.from({ length: +links[i].dataset.n }, (_, k) => { new Image().src = `${links[i].dataset.base}/s/${String(k).padStart(2, '0')}.webp`; });
    const swap = i => {
      dir = i > at ? 1 : -1;
      at = i;
      const d = links[i].dataset;
      links.forEach((x, k) => k === i ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
      $('.stage-name').textContent = d.name;
      $('.stage-desc').textContent = d.desc;
      sp.use(d);
      sign(i);
      ahead(i + dir);
      const ease = 'cubic-bezier(.16,1,.3,1)';
      sp.stage.animate([{ transform: `translateX(${dir * 70}%) scale(.55) rotate(${dir * 10}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: ease });
      $('.stage-name').animate([{ transform: `translateY(${dir * 90}%) skewY(${dir * 9}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: ease });
      $('.stage-desc').animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: ease });
    };
    pick.addEventListener('click', () => { own = true; });
    pin(stage, links.length * .55, (p, r) => {
      if (r.top > 0 || r.bottom < 0) own = false; // 벗어났다 오면 다시 스크롤을 따른다
      ghost.style.transform = `translate(${12 - p * links.length * 100 % 100 * .5}%,-50%)`;
      if (own) return;
      const x = Math.min(links.length - .001, p * links.length), i = Math.floor(x);
      if (p > 0 && at === 0 && !swap.go) { swap.go = true; ahead(1); }
      if (i !== at) swap(i);
      if (sp.frames && !sp.grab && !sp.held) sp.draw((x - i - .5) * sp.n * .6);
    });
  }

  // 5. 큰 글자 띠: 스크롤 빠르기에 따라 달리고 기운다
  const bands = [['#ai', 'AI AGENT 11', 'SOLIDWORKS', 'GITHUB'], ['#sorting', '3D LAYOUT', 'SORTING LINE', 'MACHINE DESIGN'], ['#files', 'DRAWINGS', 'PHOTOS', '3D MODELS']].map(([to, ...words], n) => {
    const sec = $(to);
    if (!sec) return;
    const b = document.createElement('div');
    b.className = `band b${n}`;
    b.setAttribute('aria-hidden', 'true');
    b.innerHTML = `<p>${Array(4).fill(words.map(w => `<span>${w}</span>`).join('')).join('')}</p>`;
    sec.before(b);
    return [b, $('p', b), n % 2 ? 1 : -1];
  }).filter(Boolean);
  let lastY = scrollY, speed = 0;
  jobs.push(() => {
    speed += (scrollY - lastY - speed) * .25;
    lastY = scrollY;
    bands.forEach(([b, p, d]) => {
      const r = b.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) return;
      const k = (innerHeight - r.top) / (innerHeight + r.height);
      p.style.transform = `translateX(${d < 0 ? -k * 22 : -24 + k * 22}%) skewX(${clamp(-speed * .25, -22, 22)}deg)`;
    });
  });

  // 6. 구간 제목: 글자가 하나씩 튀어 오른다
  const heads = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    heads.unobserve(e.target);
    e.target.classList.add('pop');
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('.head h2,.about h2,.design-top h2,.files h2,.resume h2,.contact h2').forEach(h => {
    if (h.children.length) return;
    const text = h.textContent;
    let n = 0;
    h.innerHTML = `<span class="vh">${text}</span><span aria-hidden="true">${text.split(' ').map(w => `<span class="w">${[...w].map(c => `<i style="--n:${n++}">${c}</i>`).join('')}</span>`).join(' ')}</span>`;
    h.classList.add('chars');
    heads.observe(h);
  });
  // 메뉴 막대에 두 번 읽히지 않게
  secs.forEach(s => { const v = $('h2.chars .vh', s[0]); if (v) s[1] = v.textContent; });

  // 7. 사진과 카드는 양쪽에서 날아든다
  $$('.photos .fig.rv,.docs .fig.rv,.show .fig.rv,.years .rv,.made li.rv,.case.rv').forEach((el, i) => el.style.setProperty('--x', `${i % 2 ? 130 : -130}px`));

  let queued = false, idle = 0;
  const frame = () => {
    queued = false;
    jobs.forEach(j => j());
    if (Math.abs(speed) > .3 && idle++ < 60) ask(); else idle = 0; // 기울기가 풀릴 때까지
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  frame();
}

// ---------- 출고도우미 화면 넘기기: 보이는 동안 저절로 넘어가고, 고르면 멈춘다
$$('.deck').forEach(deck => {
  const cards = $$('.deck-c li', deck), tabs = $$('.deck-t button', deck), n = cards.length;
  let at = 0, seen = false, own = calm.matches, timer = 0, left = 4600, t0 = 0;
  const lay = () => cards.forEach((c, i) => {
    const p = (i - at + n) % n;
    c.style.setProperty('--p', p);
    c.classList.toggle('back', p > 0);
    $('a', c).tabIndex = p ? -1 : 0;
    tabs[i].setAttribute('aria-pressed', !p);
  });
  const go = i => {
    if (i === at) return;
    const old = cards[at];
    if (!calm.matches && (i - at + n) % n === 1) { // 앞 화면이 빠져나간 뒤 맨 뒤로 들어간다
      old.classList.add('out');
      setTimeout(() => old.classList.remove('out'), 380);
    }
    at = i;
    lay();
  };
  const plan = () => {
    clearTimeout(timer);
    const hold = deck.matches(':hover') || deck.contains(document.activeElement);
    deck.classList.toggle('auto', !own && seen);
    deck.classList.toggle('hold', hold);
    if (own || !seen || hold) return;
    t0 = performance.now();
    timer = setTimeout(() => { left = 4600; go((at + 1) % n); plan(); }, left);
  };
  const pause = () => { if (timer && !deck.classList.contains('hold')) left = Math.max(300, left - (performance.now() - t0)); plan(); };
  const choose = i => { own = true; go(i); plan(); };
  tabs.forEach((b, i) => b.addEventListener('click', () => choose(i)));
  cards.forEach((c, i) => c.addEventListener('click', e => { if (i !== at) { e.preventDefault(); e.stopPropagation(); choose(i); } }));
  deck.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pause(); });
  deck.addEventListener('pointerleave', plan);
  deck.addEventListener('focusin', pause);
  deck.addEventListener('focusout', () => setTimeout(plan));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; left = 4600; plan(); }, { threshold: .4 }).observe($('.deck-c', deck));
  lay();
});

// ---------- 내 CAD 영상: 화면에 들어오면 소리 없이 재생, 벗어나면 멈춤. 창은 누워 있다가 일어선다
{
  const win = $('.cad-win'), v = win && $('video', win), b = $('.cad-b');
  if (v) {
    let off = calm.matches, near = false;
    if (innerWidth <= 640) v.poster = v.dataset.posterP;
    v.controls = false;
    b.hidden = false;
    const name = () => { b.textContent = v.paused ? '영상 재생' : '영상 멈추기'; };
    const play = () => v.play().catch(() => { v.controls = true; }); // 저절로 재생을 막은 브라우저
    v.addEventListener('play', name);
    v.addEventListener('pause', name);
    b.addEventListener('click', () => { off = !v.paused; off ? v.pause() : play(); });
    new IntersectionObserver(([e]) => { near = e.isIntersecting; if (!near) v.pause(); else if (!off) play(); }, { threshold: .3 }).observe(win);
    document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); else if (near && !off) play(); });
    name();
    if (!calm.matches) {
      const box = win.parentElement;
      let busy = false;
      const tilt = () => {
        busy = false;
        const r = box.getBoundingClientRect();
        if (r.top > innerHeight * 1.3 || r.bottom < 0) return;
        win.style.setProperty('--t', Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .62))));
      };
      addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(tilt); } }, { passive: true });
      addEventListener('resize', tilt);
      win.style.setProperty('--t', 0);
      tilt();
    }
  }
}

// ---------- 감리 문답은 양쪽에서, 엠버박스 글과 발표자료도 양쪽에서 들어온다
$$('.qa-q').forEach(e => e.style.setProperty('--x', '-130px'));
$$('.qa-a').forEach(e => e.style.setProperty('--x', '130px'));
$$('.ember-t').forEach(e => e.style.setProperty('--x', '-110px'));
$$('.ember-p').forEach(e => e.style.setProperty('--x', '130px'));
