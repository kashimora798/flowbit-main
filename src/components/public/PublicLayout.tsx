import PublicNavbar from "./PublicNavbar";
import PublicFooter from "./PublicFooter";
import { MarketingPopup } from "./MarketingPopup";
import { MessageCircle } from "lucide-react";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { settings } = useInstituteSettings();
  const whatsappNumber = settings?.whatsapp_number || settings?.phone || "";
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, "");

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <PublicFooter />
      <MarketingPopup />

      {/* Floating WhatsApp Button */}
      {cleanNumber && (
        <a
          href={`https://wa.me/${cleanNumber}`}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg hover:scale-110 transition-transform animate-pulse-glow"
          aria-label="Chat on WhatsApp"
        >
          <MessageCircle className="h-7 w-7" />
        </a>
      )}
    </div>
  );
}
