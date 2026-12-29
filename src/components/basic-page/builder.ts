// Runs the Basic Page builder: steps, live preview, pictures, colours, and the
// calls to /api/basic-page/*.
import { cleanPage, limits, missing, readColor, type Colors, type Look, type PageData, type SkillSettings } from '../../basic-page/page';
import { renderPage } from '../../basic-page/render';
import { getsLost, liveliest, logoColors, shrink } from './pictures';

const root = document.querySelector<HTMLElement>('[data-builder]');
if (root) start(root);

function start(root: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const $$ = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];

  const { skills, looks, samples }: { skills: SkillSettings[]; looks: Look[]; samples: Record<string, { src: string; thumb: string; by: string }> } = JSON.parse($('[data-builder-data]').textContent!);
  const editing = root.dataset.mode === 'edit';
  const steps = root.dataset.steps!.split(',');
  const form = $<HTMLFormElement>('[data-form]');
  const next = $<HTMLButtonElement>('[data-next]');
  const back = $<HTMLButtonElement>('[data-back]');
  const track = (name: string, params?: object) => (window as any).linovaTrack?.(name, params);

  const query = new URLSearchParams(location.search);
  /** A page in their account, by id. */
  let site = query.get('site') ?? '';
  /** Or by a signed link: ours when helping someone, or a new page coming through sign-up. */
  let token = editing ? location.hash.slice(1) : (query.get('draft') ?? '');
  const saved = query.has('saved');
  /** Set when we send them somewhere ourselves, so nothing asks "leave this page?" */
  let leaving = false;
  const which = () => (token ? { token } : site ? { site } : {});

  /* ── what we know so far ──────────────────────────────────────── */

  const state = {
    step: 0,
    industry: '',
    look: '',
    font: '',
    colors: {} as Partial<Colors>,
    links: {} as Record<string, string>,
    logo: '',
    photo: '',
    menu: [] as string[],
    /** null until they tick or untick the box themselves */
    logoPanel: null as boolean | null,
    panelNeeded: false,
  };
  const STORE = 'linova:basic-page';
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const words = ['name', 'description', 'tagline', 'location', 'hours', 'phone', 'email', 'instagram', 'facebook', 'tiktok'] as const;

  const skill = () => skills.find((s) => s.id === state.industry) ?? skills[0];
  const look = () => looks.find((l) => l.id === state.look) ?? looks.find((l) => l.id === skill().templates[0])!;

  const page = (): PageData =>
    cleanPage(
      {
        ...Object.fromEntries(words.map((w) => [w, field(w).value])),
        look: look().id,
        font: state.font,
        colors: state.colors,
        links: state.links,
        logoPanel: Boolean(state.logo) && (state.logoPanel ?? state.panelNeeded),
      },
      skill(),
      looks,
    );

  /* ── preview ──────────────────────────────────────────────────── */

  const frame = $<HTMLIFrameElement>('[data-frame]');
  const stage = $('[data-stage]');
  const panel = $('[data-preview]');
  let size: 'desktop' | 'phone' = 'desktop';
  let shown = '';

  function fit() {
    const phone = size === 'phone' || matchMedia('(max-width: 1023px)').matches;
    const { width, height } = stage.getBoundingClientRect();
    if (!width) return;
    const w = phone ? 390 : 1240;
    const scale = phone ? Math.min(1, width / w) : width / w;
    Object.assign(frame.style, { width: `${w}px`, height: `${height / scale}px`, transform: `translateX(${Math.max(0, (width - w * scale) / 2)}px) scale(${scale})` });
  }

  /** Until they fill something in, the preview shows what will go there. */
  function withSamples(p: PageData) {
    const sample = editing || state.photo ? undefined : samples[look().id];
    const s = skill();
    if (editing) return { p, photo: state.photo, note: '' };
    const filled = {
      ...p,
      description: p.description || 'A sentence or two about what you do goes here.',
      hours: p.hours.length ? p.hours : ['Mon to Fri: 9 AM to 6 PM', 'Sat: 10 AM to 4 PM'],
      location: p.location || (s.place === 'address' ? '123 Main St, Toronto' : 'The towns you work in'),
      phone: p.phone || (p.email || Object.keys(p.links).length ? '' : '(555) 555-0100'),
    };
    const example = !p.description || !p.hours.length || !p.location || !!sample;
    const parts = [example ? 'Anything you leave blank shows as a sample here, and stays off your real page.' : '', sample?.by ? `Sample photo by ${sample.by} on Unsplash.` : ''];
    return { p: filled, photo: state.photo || sample?.src || '', note: parts.filter(Boolean).join(' ') };
  }

  function paint() {
    // The last step shows exactly what will be published, with no samples.
    const exact = steps[state.step] === 'finish';
    const { p, photo, note } = exact ? { p: page(), photo: state.photo, note: 'This is exactly what goes online.' } : withSamples(page());
    $('[data-note]').textContent = note;
    const type = (looks.find((l) => l.id === p.font) ?? look()).type;
    const html = renderPage(p, skill(), look(), type, { logo: state.logo, photo, menu: skill().menuPictures ? state.menu : [] });
    if (html === shown) return;
    shown = html;
    // Swap the contents instead of reloading, so typing never makes it blink
    // and the preview stays where it was scrolled to.
    const doc = frame.contentDocument;
    const fresh = new DOMParser().parseFromString(html, 'text/html');
    const calm = fresh.createElement('style');
    calm.textContent = 'a{pointer-events:none}';
    fresh.head.append(calm);
    fresh.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
    if (doc?.body && doc.querySelector('main')) {
      const y = frame.contentWindow!.scrollY;
      const old = [...doc.head.querySelectorAll('style')];
      doc.head.append(...[...fresh.head.querySelectorAll('style')].map((s) => doc.importNode(s, true)));
      old.forEach((s) => s.remove());
      doc.body.replaceWith(doc.importNode(fresh.body, true));
      frame.contentWindow!.scrollTo(0, y);
    } else {
      frame.srcdoc = `<!doctype html>${fresh.documentElement.outerHTML}`;
    }
  }

  let timer = 0;
  function changed(now = false) {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      paint();
      remember();
    }, now ? 0 : 120);
  }

  new ResizeObserver(fit).observe(stage);
  $$<HTMLButtonElement>('[data-size]').forEach((b) =>
    b.addEventListener('click', () => {
      size = b.dataset.size as typeof size;
      $$('[data-size]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      fit();
    }),
  );
  const see = $('[data-see]');
  const openPreview = (open: boolean) => {
    panel.classList.toggle('open', open);
    form.inert = open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) {
      fit();
      requestAnimationFrame(() => $('[data-close]').focus());
    } else see.focus();
  };
  see.addEventListener('click', () => openPreview(true));
  $('[data-close]').addEventListener('click', () => openPreview(false));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && panel.classList.contains('open') && openPreview(false));

  /* ── messages and requests ────────────────────────────────────── */

  function say(where: string, text = '', kind: '' | 'error' | 'done' = '', undo?: () => void) {
    const el = $(`[data-status="${where}"]`);
    if (!el) return;
    el.dataset.kind = kind;
    el.textContent = text;
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'text-link small';
      b.style.marginLeft = '0.5rem';
      b.textContent = 'Undo';
      b.addEventListener('click', () => {
        undo();
        say(where, 'Put back the way it was.');
      });
      el.append(' ', b);
    }
  }

  async function call<T>(route: string, body: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`/api/basic-page/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      throw new Error("We couldn't reach the site. Check your connection and try again.");
    }
    const data = await res.json().catch(() => null);
    if (res.status === 401 && data?.signIn) {
      location.href = `/account/sign-in?next=${encodeURIComponent(location.pathname + (site ? `?site=${site}` : ''))}`;
      return new Promise(() => {}); // the page is on its way out
    }
    if (!res.ok || !data) throw new Error(data?.error ?? (res.status === 413 ? 'Your pictures are too big together. Take one off and try again.' : 'Something went wrong on our side. Try again in a minute.'));
    return data as T;
  }

  async function busy<T>(button: HTMLButtonElement, label: string, work: () => Promise<T>): Promise<T | undefined> {
    if (button.getAttribute('aria-busy') === 'true') return;
    const before = button.textContent!;
    button.setAttribute('aria-busy', 'true');
    button.textContent = label;
    try {
      return await work();
    } finally {
      button.removeAttribute('aria-busy');
      button.textContent = before;
    }
  }

  /* ── keeping their work ───────────────────────────────────────── */

  function remember() {
    // Once it is in their account, the account's copy is the one that counts.
    if (editing || site || !state.industry) return;
    const kept = { ...state, words: Object.fromEntries(words.map((w) => [w, field(w).value])) };
    try {
      localStorage.setItem(STORE, JSON.stringify(kept));
    } catch {
      // Pictures can be too big to keep; the words still are.
      try {
        localStorage.setItem(STORE, JSON.stringify({ ...kept, logo: '', photo: '', menu: [] }));
      } catch { /* storage is off: nothing is kept, nothing breaks */ }
    }
    $('[data-start-over]').hidden = false;
  }

  function recall() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null');
      if (!saved || !skills.some((s) => s.id === saved.industry)) return;
      const { words: text, ...rest } = saved;
      Object.assign(state, rest, { step: Math.min(Number(rest.step) || 0, steps.length - 1) });
      for (const w of words) field(w).value = text?.[w] ?? '';
      const radio = $$<HTMLInputElement>('[name="industry"]').find((r) => r.value === state.industry);
      if (radio) radio.checked = true;
    } catch { /* nothing usable was kept */ }
  }

  document.querySelector('[data-start-over]')?.addEventListener('click', () => {
    if (!$('[data-start-over]').dataset.sure) {
      $('[data-start-over]').dataset.sure = '1';
      $('[data-start-over]').textContent = 'Yes, clear everything I filled in';
      return;
    }
    clearTimeout(timer);
    try {
      localStorage.removeItem(STORE);
    } catch { /* nothing to clear */ }
    location.href = '/start';
  });

  /* ── the form follows the kind of business ────────────────────── */

  function forIndustry() {
    const s = skill();
    $('[data-ask="description"]').textContent = s.descriptionAsk;
    $('[data-ask="photo"]').textContent = `${s.photoAsk}.`;
    $('[data-ask="location"]').textContent = s.place === 'address' ? 'Address' : 'Where do you work?';
    field('location').placeholder = s.place === 'address' ? '123 Main St, Toronto' : 'Vaughan, Richmond Hill and Markham';
    field('location').autocomplete = s.place === 'address' ? 'street-address' : 'off';
    $('[data-menu-pictures]').hidden = !s.menuPictures;
    const needs = root.querySelector<HTMLElement>('[data-needs-industry]');
    if (needs) needs.hidden = !state.industry;

    const box = $('[data-links]');
    box.replaceChildren(
      ...s.links.map((l) => {
        const label = document.createElement('label');
        label.className = 'flex flex-col gap-2';
        label.innerHTML = '<span class="ask"></span><input class="field" type="url" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://">';
        const ask = label.querySelector('span')!;
        ask.textContent = l.ask;
        const input = label.querySelector('input')!;
        input.value = state.links[l.key] ?? '';
        input.addEventListener('input', () => {
          state.links[l.key] = input.value;
          clearWrong();
          changed();
        });
        return label;
      }),
    );
    showTemplates();
  }

  let all = false;
  function showTemplates() {
    const first = skill().templates;
    const current = look().id;
    const box = $('[data-templates]');
    $$('[data-template]')
      .sort((a, b) => order(a) - order(b))
      .forEach((el) => {
        const id = el.dataset.template!;
        el.hidden = !(all || first.includes(id) || id === current);
        el.querySelector('input')!.checked = id === current;
        box.append(el);
      });
    function order(el: HTMLElement) {
      const i = first.indexOf(el.dataset.template!);
      return i < 0 ? 100 + looks.findIndex((l) => l.id === el.dataset.template) : i;
    }
    $('[data-all-templates]').hidden = all;
  }
  $('[data-all-templates]').addEventListener('click', () => {
    all = true;
    showTemplates();
    $$<HTMLInputElement>('[data-template]:not([hidden]) input')[skill().templates.length]?.focus();
  });

  /* ── colours and fonts ────────────────────────────────────────── */

  const colorKeys = ['main', 'background', 'second'] as const;

  function showColors(skip?: HTMLElement) {
    const p = page();
    for (const key of colorKeys) {
      $<HTMLInputElement>(`[data-color-pick="${key}"]`).value = p.colors[key];
      const text = $<HTMLInputElement>(`[data-color-text="${key}"]`);
      if (text !== skip) text.value = p.colors[key];
      if (text !== skip) text.removeAttribute('aria-invalid');
    }
    (field('font') as unknown as HTMLSelectElement).value = p.font;
    $('[data-reset-colors]').hidden = !Object.keys(state.colors).length && (!state.font || state.font === look().id);
    void checkLogo();
  }

  async function checkLogo() {
    $('[data-logo-panel]').hidden = !state.logo;
    if (state.logo) {
      const needed = await getsLost(state.logo, page().colors.background).catch(() => false);
      if (needed !== state.panelNeeded) {
        state.panelNeeded = needed;
        changed(true);
      }
    }
    field('logoPanel').checked = state.logoPanel ?? state.panelNeeded;
  }

  for (const key of colorKeys) {
    $<HTMLInputElement>(`[data-color-pick="${key}"]`).addEventListener('input', (e) => {
      state.colors[key] = (e.target as HTMLInputElement).value;
      $('[data-wrong="color"]').hidden = true;
      showColors();
      changed();
    });
    const text = $<HTMLInputElement>(`[data-color-text="${key}"]`);
    text.addEventListener('input', () => {
      const c = readColor(text.value);
      if (!c) return;
      state.colors[key] = c;
      text.removeAttribute('aria-invalid');
      $('[data-wrong="color"]').hidden = true;
      showColors(text);
      changed();
    });
    // Only complain once they have finished typing.
    text.addEventListener('change', () => {
      const bad = !readColor(text.value);
      text.toggleAttribute('aria-invalid', false);
      if (bad) text.setAttribute('aria-invalid', 'true');
      $('[data-wrong="color"]').hidden = !bad;
    });
  }
  field('font').addEventListener('change', () => {
    state.font = field('font').value;
    showColors();
    changed(true);
  });
  $('[data-reset-colors]').addEventListener('click', () => {
    state.colors = {};
    state.font = '';
    $('[data-wrong="color"]').hidden = true;
    showColors();
    changed(true);
  });
  field('logoPanel').addEventListener('change', () => {
    state.logoPanel = field('logoPanel').checked;
    changed(true);
  });

  /** Applies a matched look and hands back a way to undo it. */
  function apply(match: { colors: Partial<Colors>; font: string }) {
    const before = { colors: { ...state.colors }, font: state.font };
    const good = Object.fromEntries(Object.entries(match.colors).filter(([, v]) => v)) as Partial<Colors>;
    if (!Object.keys(good).length && !match.font) return null;
    state.colors = { ...state.colors, ...good };
    if (match.font) state.font = match.font;
    showColors();
    changed(true);
    return () => {
      Object.assign(state, before);
      showColors();
      changed(true);
    };
  }

  /* ── pictures ─────────────────────────────────────────────────── */

  function showPictures() {
    for (const kind of ['logo', 'photo', 'menu'] as const) {
      const box = $(`[data-picture="${kind}"]`);
      box.querySelectorAll('figure').forEach((f) => f.remove());
      const list = kind === 'menu' ? state.menu : [state[kind]].filter(Boolean);
      const add = box.querySelector('label')!;
      list.forEach((src, i) => {
        const fig = document.createElement('figure');
        const img = document.createElement('img');
        img.src = src;
        img.alt = kind === 'menu' ? `Menu picture ${i + 1}` : `Your ${kind}`;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', kind === 'menu' ? `Remove menu picture ${i + 1}` : `Remove the ${kind}`);
        remove.addEventListener('click', () => {
          if (kind === 'menu') state.menu.splice(i, 1);
          else state[kind] = '';
          if (kind === 'logo') state.logoPanel = null;
          say(kind);
          showPictures();
          void checkLogo();
          changed(true);
          add.querySelector('input')!.focus();
        });
        fig.append(img, remove);
        box.insertBefore(fig, add);
      });
      add.hidden = kind === 'menu' && state.menu.length >= limits.menuPictures;
      const text = add.lastChild!;
      text.textContent = kind === 'menu' ? (list.length ? 'Add another' : 'Add menu pictures') : list.length ? `Change the ${kind}` : `Add a ${kind}`;
    }
  }

  for (const kind of ['logo', 'photo', 'menu'] as const) {
    const input = $<HTMLInputElement>(`[data-picture="${kind}"] input`);
    input.addEventListener('change', async () => {
      const files = [...(input.files ?? [])];
      input.value = '';
      if (!files.length) return;
      say(kind, files.length > 1 ? 'Adding your pictures…' : 'Adding your picture…');
      let failed = 0;
      const room = kind === 'menu' ? limits.menuPictures - state.menu.length : 1;
      for (const file of files.slice(0, room)) {
        try {
          const src = await shrink(file, kind);
          if (kind === 'menu') state.menu.push(src);
          else state[kind] = src;
        } catch {
          failed++;
        }
      }
      showPictures();
      changed(true);
      if (failed) say(kind, "We couldn't open that picture. Save it as a JPG or PNG and try again.", 'error');
      else if (files.length > room) say(kind, `Only ${limits.menuPictures} menu pictures fit, so we kept the first ones.`);
      else say(kind);
      if (kind === 'logo' && !failed) await matchToLogo();
    });
  }

  let matching = 0;
  async function matchToLogo() {
    const turn = ++matching;
    const logo = state.logo;
    state.logoPanel = null;
    void checkLogo();
    say('logo', 'Matching the colours and fonts to your logo…');
    const found = await logoColors(logo).catch(() => [] as string[]);
    let undo: (() => void) | null = null;
    let text = 'Matched the colours and fonts to your logo.';
    try {
      undo = apply(await call<{ colors: Colors; font: string }>('match-logo', { logo, colors: found }));
    } catch {
      if (turn !== matching || state.logo !== logo) return;
      undo = apply({ colors: { main: liveliest(found) }, font: '' });
      text = 'Took the button colour from your logo. Pick the fonts below.';
    }
    if (turn !== matching || state.logo !== logo) return;
    if (undo) say('logo', text, 'done', undo);
    else say('logo');
  }

  /* ── reading their website ────────────────────────────────────── */

  const readButton = root.querySelector<HTMLButtonElement>('[data-read-site]');
  async function readSite() {
    const url = field('website').value.trim();
    if (!url) {
      say('site', 'Type your website address first.', 'error');
      field('website').focus();
      return;
    }
    say('site', 'This can take up to 30 seconds.');
    try {
      const got = await busy(readButton!, 'Reading…', () =>
        call<{ page: PageData; colors: Colors; font: string; logo: string; photo: string }>('read-site', { industry: state.industry, url }),
      );
      if (!got) return;
      // Never write over something they typed themselves.
      const kept: string[] = [];
      for (const w of words) {
        const value = w === 'hours' ? got.page.hours.join('\n') : got.page[w];
        if (value && !field(w).value.trim()) field(w).value = value;
        if (value) kept.push(w);
      }
      for (const [k, v] of Object.entries(got.page.links)) if (!state.links[k]) state.links[k] = v;
      if (got.logo && !state.logo) state.logo = await shrink(got.logo, 'logo').catch(() => '');
      if (got.photo && !state.photo) state.photo = await shrink(got.photo, 'photo').catch(() => '');
      apply(got);
      forIndustry();
      showPictures();
      void checkLogo();
      changed(true);
      say('site', kept.length || state.logo ? 'Got it. Check each step, since websites can be out of date.' : "We opened it but didn't find much. Fill in the rest yourself.", kept.length ? 'done' : '');
    } catch (err) {
      say('site', (err as Error).message, 'error');
    }
  }
  readButton?.addEventListener('click', readSite);
  form.querySelector('[name="website"]')?.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key !== 'Enter') return;
    e.preventDefault();
    void readSite();
  });

  /* ── tagline suggestions, only when asked for ─────────────────── */

  const suggest = $<HTMLButtonElement>('[data-suggest]');
  suggest.addEventListener('click', async () => {
    const box = $('[data-suggestions]');
    say('tagline');
    if (!field('description').value.trim()) {
      say('tagline', 'Write the description first, so there is something to work from.', 'error');
      field('description').focus();
      return;
    }
    try {
      const got = await busy(suggest, 'Thinking of a few…', () => call<{ options: string[] }>('suggest-tagline', { page: { ...page(), industry: state.industry } }));
      if (!got) return;
      box.replaceChildren(
        ...got.options.map((o) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = o;
          b.addEventListener('click', () => {
            field('tagline').value = o;
            box.hidden = true;
            field('tagline').focus();
            changed(true);
          });
          return b;
        }),
      );
      box.hidden = false;
      suggest.textContent = 'Suggest different ones';
    } catch (err) {
      say('tagline', (err as Error).message, 'error');
    }
  });

  /* ── steps ────────────────────────────────────────────────────── */

  function clearWrong() {
    $$('[data-wrong]').forEach((w) => (w.hidden = true));
    $$('[aria-invalid]').forEach((w) => w.removeAttribute('aria-invalid'));
  }

  function detailsReady() {
    const p = page();
    clearWrong();
    let first: HTMLElement | null = null;
    if (!p.name) {
      $('[data-wrong="name"]').hidden = false;
      field('name').setAttribute('aria-invalid', 'true');
      first = field('name');
    }
    if (missing({ ...p, name: 'x' }).length) {
      $('[data-wrong="contact"]').hidden = false;
      first ??= field('phone');
    }
    first?.focus();
    return !first;
  }

  function go(to: number, focus = true) {
    state.step = Math.max(0, Math.min(to, steps.length - 1));
    const name = steps[state.step];
    $$('[data-step]').forEach((s) => (s.hidden = s.dataset.step !== name));
    $('[data-progress]').textContent = `Step ${state.step + 1} of ${steps.length}`;
    back.hidden = state.step === 0;
    const laterButton = root.querySelector<HTMLButtonElement>('[data-later]');
    if (laterButton) laterButton.hidden = !state.industry || state.step === 0;
    void keepUp();
    next.textContent = name !== 'finish' ? 'Continue' : editing ? 'Save changes' : 'Go to payment';
    say('finish');
    changed(true);
    if (focus) {
      scrollTo(0, 0);
      $(`[data-step="${name}"] h1`).focus({ preventScroll: true });
    }
  }

  back.addEventListener('click', () => go(state.step - 1));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = steps[state.step];
    if (name === 'business') {
      if (!state.industry) {
        $('[data-progress]').textContent = 'Pick the closest match to carry on.';
        $<HTMLInputElement>('[name="industry"]').focus();
        return;
      }
      track('basic_page_start', { industry: state.industry });
    }
    if (name === 'details' && !detailsReady()) return;
    if (name !== 'finish') return go(state.step + 1);

    if (!detailsReady()) {
      go(steps.indexOf('details'));
      detailsReady();
      return;
    }
    const body = whole();
    try {
      if (editing) {
        const done = await busy(next, 'Saving…', () => call<{ address: string }>('page', { action: 'save', ...which(), ...body }));
        if (!done) return;
        next.classList.add('confirmed');
        next.addEventListener('animationend', () => next.classList.remove('confirmed'), { once: true });
        say('finish', 'Saved. Your page updates within about a minute.', 'done');
      } else {
        if (!field('agreed').checked) {
          say('finish', 'Tick the box to agree to the terms first.', 'error');
          field('agreed').focus();
          return;
        }
        say('finish', 'Checking your page, then opening the payment page.');
        const billing = chosenBilling();
        const done = await busy(next, 'Checking…', () => call<{ url?: string; signIn?: string; site?: string }>('checkout', { ...body, ...which(), billing, agreed: true }));
        if (!done) return;
        if (done.signIn) return leaveFor(done.signIn);
        track('basic_page_checkout', { billing });
        inAccount(done.site!);
        leaving = true;
        location.href = done.url!;
      }
    } catch (err) {
      say('finish', (err as Error).message, 'error');
    }
  });

  /* ── keeping it in their account ──────────────────────────────── */

  /** Everything they have made so far, as the server wants it. */
  const whole = () => ({ page: { ...page(), industry: state.industry }, logo: state.logo, photo: state.photo, menu: skill().menuPictures ? state.menu : [] });
  const chosenBilling = () => $$<HTMLInputElement>('[name="billing"]').find((b) => b.checked)!.value;

  /** The account has it now, so this browser doesn't need its own copy. */
  function inAccount(id: string) {
    site = id;
    kept = snapshot();
    history.replaceState(null, '', `/start?site=${id}`);
    clearTimeout(timer);
    try {
      localStorage.removeItem(STORE);
    } catch { /* storage is off */ }
  }
  /** Off to sign up. The page is saved and comes along in the address. */
  function leaveFor(address: string) {
    try {
      localStorage.removeItem(STORE);
    } catch { /* storage is off */ }
    location.href = address;
  }

  /** What the account last had, to know when something is unsaved. */
  let kept = '';
  const snapshot = () => JSON.stringify([whole(), chosenBilling()]);
  /** Quietly keeps the account's copy up to date as they move between steps. */
  async function keepUp() {
    if (editing || !site || snapshot() === kept) return;
    const now = snapshot();
    try {
      await call('checkout', { ...whole(), site, billing: chosenBilling(), save: true });
      kept = now;
    } catch { /* they can still press save, and leaving asks first */ }
  }
  addEventListener('beforeunload', (e) => {
    if (!editing && site && !leaving && snapshot() !== kept) e.preventDefault();
  });

  const later = root.querySelector<HTMLButtonElement>('[data-later]');
  later?.addEventListener('click', async () => {
    say('later', '');
    try {
      const done = await busy(later, 'Saving…', () => call<{ signIn?: string; site?: string }>('checkout', { ...whole(), ...which(), billing: chosenBilling(), save: true }));
      if (!done) return;
      if (done.signIn) return leaveFor(done.signIn);
      inAccount(done.site!);
      $('[data-start-over]').hidden = true;
      say('later', 'Saved to your account. Carry on, or come back any time in the next 30 days.', 'done');
    } catch (err) {
      say('later', (err as Error).message, 'error');
    }
  });

  form.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if ((words as readonly string[]).includes(t.name)) {
      if (t.hasAttribute('aria-invalid') || !$('[data-wrong="contact"]').hidden) clearWrong();
      changed();
    }
  });
  form.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'industry') {
      state.industry = t.value;
      state.look = '';
      all = false;
      forIndustry();
      showColors();
      changed(true);
      $('[data-progress]').textContent = `Step 1 of ${steps.length}`;
    }
    if (t.name === 'look') {
      state.look = t.value;
      showColors();
      showTemplates();
      t.focus();
      changed(true);
    }
  });

  /* ── opening a page that is already saved ─────────────────────── */

  async function openPage() {
    const loading = document.querySelector<HTMLElement>('[data-loading]');
    try {
      if (!token && !site) return location.replace('/account');
      const got = await call<{ site: string; page: PageData; logo: string; photo: string; menu: string[]; status: string; billing: string; address: string }>('page', { action: 'open', ...which() });
      // Only a page that isn't online yet opens in the full builder, and the other way around.
      if (editing !== (got.status !== 'draft')) return location.replace(editing ? `/start?site=${got.site}` : `/account/site/${got.site}`);
      Object.assign(state, { industry: got.page.industry, look: got.page.look, font: got.page.font, colors: { ...got.page.colors }, links: { ...got.page.links }, logo: got.logo, photo: got.photo, menu: got.menu, logoPanel: got.page.logoPanel });
      for (const w of words) field(w).value = w === 'hours' ? got.page.hours.join('\n') : got.page[w];
      if (!editing) {
        const radio = $$<HTMLInputElement>('[name="industry"]').find((r) => r.value === state.industry);
        if (radio) radio.checked = true;
        const plan = $$<HTMLInputElement>('[name="billing"]').find((r) => r.value === got.billing);
        if (plan) plan.checked = true;
        // Arriving from the sign-up link: from here on it is theirs, by its own address.
        token = '';
        inAccount(got.site);
        state.step = missing(page()).length ? 1 : steps.length - 1;
        kept = snapshot();
        document.documentElement.classList.remove('opening');
        ready();
        if (saved) say('later', 'Saved to your account. Carry on, or come back any time in the next 30 days.', 'done');
        return;
      }
      $<HTMLAnchorElement>('[data-page-link]').href = got.address;
      const download = $<HTMLButtonElement>('[data-download]');
      download.hidden = got.status !== 'owned';
      download.addEventListener('click', async () => {
        try {
          const r = await busy(download, 'Preparing…', () => call<{ html: string; file: string }>('page', { action: 'download', ...which() }));
          if (!r) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([r.html], { type: 'text/html' }));
          a.download = r.file;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          say('account', 'Downloaded. You can put this file on any web host.', 'done');
        } catch (err) {
          say('account', (err as Error).message, 'error');
        }
      });
      if (loading) loading.hidden = true;
      root.hidden = false;
      ready();
    } catch (err) {
      if (loading) {
        loading.querySelector('h1')!.textContent = "We couldn't open your page";
        loading.querySelector('p')!.textContent = (err as Error).message;
      }
    }
  }

  function ready() {
    forIndustry();
    showPictures();
    showColors();
    go(state.step, false);
    fit();
    paint();
  }

  // Arriving from /plans with yearly or "buy it" already chosen.
  const pay = query.get('pay');
  const chosen = $$<HTMLInputElement>('[name="billing"]').find((b) => b.value === pay);
  if (chosen) chosen.checked = true;

  if (editing || token || site) void openPage();
  else {
    recall();
    ready();
  }
}
