import { Icon } from "@/components/fx/icon";
import { supportPhone } from "@/lib/mock/settings";

/** Opens a WhatsApp chat with Fonex, with the message already written. */
export function WhatsAppLink({
  message,
  className = "btn sec2",
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={`https://wa.me/${supportPhone.whatsapp}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      <Icon name="chat" size={20} />
      {children}
    </a>
  );
}
