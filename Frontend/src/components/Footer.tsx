export default function Footer() {
  return (
    <footer className="app-footer">
      <span className="app-footer-brand">SMARTPASS</span>
      <span>© {new Date().getFullYear()} SmartPass. All rights reserved.</span>
      <span className="app-footer-tagline">Simple visitor management for teams.</span>
    </footer>
  );
}
