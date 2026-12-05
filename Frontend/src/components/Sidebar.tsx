interface SidebarProps {
  items: Array<{ label: string; onClick: () => void }>;
}

export default function Sidebar({ items }: SidebarProps) {
  return (
    <aside className="app-sidebar">
      <nav aria-label="Main navigation">
        {items.map((item) => (
          <button type="button" key={item.label} onClick={item.onClick}>{item.label}</button>
        ))}
      </nav>
    </aside>
  );
}
