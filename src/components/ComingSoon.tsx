import Logo from "./Logo";

// The page visitors see before launch (lib/comingSoon.ts). It sits on top of the
// site and only shows while <html> has data-soon (globals.css, "Coming soon").
export default function ComingSoon() {
  return (
    <div className="soon-page" dir="ltr">
      <div className="soon-grid" aria-hidden="true" />
      <div className="soon-body">
        <Logo className="soon-logo" />
        <p className="soon-chip">Coming soon</p>
        <div className="soon-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
      <p className="soon-foot">hulhangu.com</p>
    </div>
  );
}
