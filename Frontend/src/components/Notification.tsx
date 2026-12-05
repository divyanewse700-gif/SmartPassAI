interface NotificationProps {
  message: string;
  onDismiss: () => void;
}

export default function Notification({ message, onDismiss }: NotificationProps) {
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <span>{message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notification">×</button>
    </div>
  );
}
