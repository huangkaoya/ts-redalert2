import { downloadInProgressClassName } from './DownloadInProgress';

let __export_SplashScreen: typeof i;
class i {
  width: number;
  height: number;
  rendered: boolean;
  el!: HTMLDivElement;
  loadingEl!: HTMLDivElement;
  downloadStatusEl!: HTMLDivElement;
  progressEl!: HTMLDivElement;
  progressBarEl!: HTMLDivElement;
  versionEl!: HTMLDivElement;
  copyrightEl!: HTMLDivElement;
  disclaimerEl!: HTMLDivElement;

  constructor(e: number, t: number, private readonly feedbackUrl?: string) {
    ((this.width = e), (this.height = t), (this.rendered = !1));
  }
  render(r: HTMLElement): void {
    if (!this.rendered) {
      let e = (this.el = document.createElement('div'));
      ((e.style.backgroundColor = 'black'),
        (e.style.color = 'white'),
        (e.style.padding = '10px'),
        (e.style.boxSizing = 'border-box'),
        (e.style.backgroundRepeat = 'no-repeat'),
        (e.style.backgroundPosition = '50% 50%'),
        (e.style.textShadow = '1px 1px black'),
        this.updateSize());
      var s = (this.loadingEl = document.createElement('div'));
      e.appendChild(s);
      const downloadStatusEl = this.downloadStatusEl = document.createElement('div');
      downloadStatusEl.className = downloadInProgressClassName;
      downloadStatusEl.setAttribute('role', 'status');
      downloadStatusEl.hidden = true;
      e.appendChild(downloadStatusEl);
      const progressGroup = document.createElement('div');
      ((progressGroup.style.width = '360px'),
        (progressGroup.style.maxWidth = '45%'),
        (progressGroup.style.marginTop = '8px'),
        e.appendChild(progressGroup));
      const versionEl = (this.versionEl = document.createElement('div'));
      ((versionEl.style.marginBottom = '5px'),
        (versionEl.style.color = '#ddd'),
        (versionEl.style.fontSize = '12px'),
        progressGroup.appendChild(versionEl));
      const progressLabel = document.createElement('div');
      ((progressLabel.textContent = '启动进度'),
        (progressLabel.style.marginBottom = '4px'),
        (progressLabel.style.color = '#bbb'),
        (progressLabel.style.fontSize = '12px'),
        progressGroup.appendChild(progressLabel));
      const progressEl = (this.progressEl = document.createElement('div'));
      ((progressEl.role = 'progressbar'),
        progressEl.setAttribute('aria-label', '启动进度'),
        progressEl.setAttribute('aria-valuemin', '0'),
        progressEl.setAttribute('aria-valuemax', '100'),
        (progressEl.style.height = '8px'),
        (progressEl.style.overflow = 'hidden'),
        (progressEl.style.border = '1px solid #666'),
        (progressEl.style.background = '#181818'),
        progressGroup.appendChild(progressEl));
      const progressBarEl = (this.progressBarEl = document.createElement('div'));
      ((progressBarEl.style.height = '100%'),
        (progressBarEl.style.background = 'linear-gradient(90deg, #8f7400, yellow)'),
        (progressBarEl.style.boxShadow = '0 0 8px rgba(255, 255, 0, 0.35)'),
        (progressBarEl.style.transition = 'width 300ms ease-out'),
        progressEl.appendChild(progressBarEl),
        this.setProgress(12));
      if (this.feedbackUrl) {
        const feedbackEl = document.createElement('div');
        ((feedbackEl.style.marginTop = '8px'),
          (feedbackEl.style.color = '#bbb'),
          (feedbackEl.style.fontSize = '12px'),
          feedbackEl.append('遇到问题，可访问 '));
        const feedbackLink = document.createElement('a');
        ((feedbackLink.href = this.feedbackUrl),
          (feedbackLink.target = '_blank'),
          (feedbackLink.rel = 'noopener noreferrer'),
          (feedbackLink.textContent = feedbackLinkLabel(this.feedbackUrl)),
          (feedbackLink.style.color = 'yellow'),
          feedbackEl.appendChild(feedbackLink),
          feedbackEl.append(' 反馈问题。'),
          progressGroup.appendChild(feedbackEl));
      }
      let t = (this.copyrightEl = document.createElement('div'));
      ((t.style.position = 'absolute'),
        (t.style.bottom = '10px'),
        (t.style.right = '10px'),
        (t.style.textAlign = 'right'),
        e.appendChild(t));
      let i = (this.disclaimerEl = document.createElement('div'));
      ((i.style.position = 'absolute'),
        (i.style.bottom = '10px'),
        (i.style.left = '10px'),
        e.appendChild(i),
        r.appendChild(e),
        (this.rendered = !0));
    }
  }
  setBackgroundImage(e: string): void {
    this.el.style.backgroundImage = `url(${e})`;
  }
  setLoadingText(e: string): void {
    this.loadingEl.innerHTML = e;
    const match = e.match(/(\d{1,3}(?:\.\d+)?)\s*%/);
    if (match) this.setProgress(20 + Math.min(100, Number(match[1])) * 0.6);
  }
  setDownloadStatus(text = ''): void {
    this.downloadStatusEl.textContent = text;
    this.downloadStatusEl.hidden = !text;
  }
  setVersionText(e: string): void {
    this.versionEl.textContent = `加载版本：${e}`;
  }
  setProgress(e: number): void {
    if (!this.progressEl || !this.progressBarEl || !Number.isFinite(e)) return;
    const value = Math.max(0, Math.min(100, Math.round(e)));
    this.progressEl.setAttribute('aria-valuenow', String(value));
    this.progressBarEl.style.width = `${value}%`;
  }
  setCopyrightText(e: string): void {
    this.copyrightEl.innerHTML = e.replace(/\n/g, '<br />');
  }
  setDisclaimerText(e: string): void {
    this.disclaimerEl.innerHTML = e.replace(/\n/g, '<br />');
  }
  setSize(e: number, t: number): void {
    ((this.width = e), (this.height = t), this.updateSize());
  }
  updateSize(): void {
    this.el && ((this.el.style.width = this.width + 'px'), (this.el.style.height = this.height + 'px'));
  }
  destroy(): void {
    this.rendered && (this.el.remove(), (this.rendered = !1));
  }
}

function feedbackLinkLabel(url: string): string {
  try {
    return new URL(url, window.location.href).hostname || url;
  } catch {
    return url;
  }
}

__export_SplashScreen = i;
export { __export_SplashScreen as SplashScreen };
