interface NavbarProps {
  userName?: string;
  onLogout?: () => void;
}

export default function Navbar({ userName, onLogout }: NavbarProps) {
  return (
    <header className="app-navbar">
      <strong>SmartPass</strong>
      {userName && <span>{userName}</span>}
      {onLogout && <button type="button" onClick={onLogout}>Sign out</button>}
    </header>
  );
}
