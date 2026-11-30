export {};

const reader = document.querySelector<HTMLElement>('[data-software-reader]');
const copyButton = document.querySelector<HTMLTemplateElement>('[data-software-copy-template]')?.content.querySelector('button');
const copyAnnouncement = document.querySelector<HTMLElement>('[data-software-copy-announcement]');

if (copyButton && copyAnnouncement) {
  for (const code of reader?.querySelectorAll<HTMLElement>('.software-prose pre code') ?? []) {
    const pre = code.closest('pre')!;
    const wrapper = document.createElement('div');
    wrapper.className = 'software-code';
    const button = copyButton.cloneNode(true) as HTMLButtonElement;
    pre.before(wrapper);
    wrapper.append(pre, button);

    let reset: number | undefined;
    button.addEventListener('click', async () => {
      window.clearTimeout(reset);
      copyAnnouncement.textContent = '';
      try {
        await navigator.clipboard.writeText(code.textContent ?? '');
        button.dataset.state = 'success';
        copyAnnouncement.textContent = '已复制代码';
      } catch {
        button.dataset.state = 'error';
        copyAnnouncement.textContent = '复制失败';
      }
      reset = window.setTimeout(() => { delete button.dataset.state; }, 1600);
    });
  }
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
