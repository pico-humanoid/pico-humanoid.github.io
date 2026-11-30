export {};

const reader = document.querySelector<HTMLElement>('[data-software-reader]');

for (const code of reader?.querySelectorAll<HTMLElement>('.software-prose pre code') ?? []) {
  const pre = code.closest('pre')!;
  const wrapper = document.createElement('div');
  wrapper.className = 'software-code';
  const button = document.createElement('button');
  button.className = 'software-copy';
  button.type = 'button';
  button.textContent = '复制代码';
  button.setAttribute('aria-live', 'polite');
  pre.before(wrapper);
  wrapper.append(pre, button);

  let reset: number | undefined;
  button.addEventListener('click', async () => {
    window.clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      button.textContent = '已复制';
    } catch {
      button.textContent = '复制失败';
    }
    reset = window.setTimeout(() => { button.textContent = '复制代码'; }, 1600);
  });
}

const mobile = matchMedia('(max-width: 1040px)');
const panels = reader?.querySelectorAll<HTMLDetailsElement>('[data-software-panel]') ?? [];
function setPanelDefaults() {
  for (const panel of panels) panel.open = !mobile.matches;
}
setPanelDefaults();
mobile.addEventListener('change', setPanelDefaults);

const article = reader?.querySelector<HTMLElement>('[data-reading-article]');
const header = document.querySelector<HTMLElement>('.site-header');
const progress = document.querySelector<HTMLElement>('[data-reading-progress]');
const tocLinks = [...(reader?.querySelectorAll<HTMLAnchorElement>('[data-software-toc] a') ?? [])];
const sections = tocLinks.map(link => ({
  link,
  heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
}));

if (article && progress && header) {
  const indicator = progress.firstElementChild as HTMLElement;
  let frame = 0;

  function updateReadingPosition() {
    frame = 0;
    const headerHeight = header!.getBoundingClientRect().bottom;
    const bounds = article!.getBoundingClientRect();
    const distance = bounds.height - innerHeight + headerHeight;
    progress!.hidden = distance <= 0;
    progress!.style.top = `${headerHeight}px`;
    indicator.style.transform = `scaleX(${Math.max(0, Math.min(1, (headerHeight - bounds.top) / Math.max(1, distance)))})`;

    let current = sections[0]?.link;
    for (const { link, heading } of sections) {
      if (heading && heading.getBoundingClientRect().top <= headerHeight + 36) current = link;
    }
    for (const { link } of sections) {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(updateReadingPosition);
  }

  addEventListener('scroll', scheduleUpdate, { passive: true });
  addEventListener('resize', scheduleUpdate);
  const observer = new ResizeObserver(scheduleUpdate);
  observer.observe(article);
  observer.observe(header);
  scheduleUpdate();
}
