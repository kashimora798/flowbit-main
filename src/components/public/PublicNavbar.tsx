import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Menu, ChevronDown, Phone, Mail } from "lucide-react";
import { useInstituteSettings } from "@/hooks/useInstituteSettings";
import { useAuth } from "@/contexts/AuthContext";
import defaultLogo from "@/assets/logo.png";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/courses", label: "Courses" },
  { href: "/contact", label: "Contact Us" },
];

const portalLinks = [
  { href: "/portal/admin", label: "Admin Portal" },
  { href: "/portal/finance", label: "Finance Portal" },
  { href: "/portal/teacher", label: "Teacher Portal" },
  { href: "/portal/student", label: "Student Portal" },
  { href: "/portal/parent", label: "Parent Portal" },
];

export default function PublicNavbar() {
  const location = useLocation();
  const { settings, loading } = useInstituteSettings();
  const { user, role } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const instituteName = settings?.name || "FlowBit";
  const logoSrc = settings?.logo_url || defaultLogo;
  const phone = settings?.phone || "+91 98765 43210";
  const email = settings?.email || "info@flowbit.in";

  const nameParts = instituteName.split(" ");
  const firstPart = nameParts.slice(0, -1).join(" ");
  const lastPart = nameParts[nameParts.length - 1];

  return (
    <>
      {/* Top utility bar */}
      <div className="hidden md:block bg-foreground text-background">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 sm:px-6 text-xs">
          <div className="flex items-center gap-5">
            <a href={`tel:${phone}`} className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <Phone className="h-3 w-3" /> {phone}
            </a>
            <a href={`mailto:${email}`} className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <Mail className="h-3 w-3" /> {email}
            </a>
          </div>
          <div className="flex items-center gap-3">
            {portalLinks.map((p) => (
              <Link key={p.href} to={p.href} className="hover:text-primary transition-colors font-medium">
                {p.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Main nav */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "glass-blur shadow-md" : "bg-background shadow-sm"}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            {loading ? (
              <>
                <Skeleton className="h-11 w-11 rounded-xl" />
                <Skeleton className="h-5 w-32" />
              </>
            ) : (
              <>
                <img src={logoSrc} alt={`${instituteName} Logo`} className="h-11 w-11 rounded-lg object-cover shadow-sm" />
                <span className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight text-foreground leading-tight line-clamp-2 max-w-[150px] sm:max-w-[220px] md:max-w-[320px]">
                  {firstPart ? `${firstPart} ` : ""}<span className="text-primary">{lastPart}</span>
                </span>
              </>
            )}
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                className={`relative rounded-lg px-4 py-2 text-sm font-medium transition-colors hover:text-primary ${
                  location.pathname === l.href ? "text-primary font-semibold" : "text-foreground"
                }`}
              >
                {l.label}
                {location.pathname === l.href && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-6 rounded-full bg-primary" />
                )}
              </Link>
            ))}
            {user && role ? (
              <Link to={`/${role}`}>
                <Button size="sm" className="ml-3 rounded-full shadow-md animate-pulse-glow">Go to Dashboard</Button>
              </Link>
            ) : (
              <Link to="/register">
                <Button size="sm" className="ml-3 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md">
                  Register Now
                </Button>
              </Link>
            )}
          </nav>

          {/* Mobile slide-in menu */}
          <Sheet>
            <SheetTrigger asChild>
              <button className="md:hidden">
                <Menu className="h-6 w-6" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-0">
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-2 border-b px-4 py-4">
                  {loading ? (
                    <>
                      <Skeleton className="h-10 w-10 rounded-lg" />
                      <Skeleton className="h-4 w-24" />
                    </>
                  ) : (
                    <>
                      <img src={logoSrc} alt={`${instituteName} Logo`} className="h-10 w-10 rounded-lg object-cover" />
                      <span className="text-sm font-bold text-foreground leading-tight line-clamp-2">
                        {instituteName}
                      </span>
                    </>
                  )}
                </div>

                <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-1">
                  {navLinks.map((l) => (
                    <SheetClose key={l.href} asChild>
                      <Link
                        to={l.href}
                        className={`block rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                          location.pathname === l.href
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-muted hover:text-primary"
                        }`}
                      >
                        {l.label}
                      </Link>
                    </SheetClose>
                  ))}
                </nav>

                <div className="border-t px-4 py-4 space-y-2">
                  {user && role ? (
                    <SheetClose asChild>
                      <Link to={`/${role}`}>
                        <Button className="w-full rounded-full">Go to Dashboard</Button>
                      </Link>
                    </SheetClose>
                  ) : (
                    <>
                      <SheetClose asChild>
                        <Link to="/register">
                          <Button className="w-full rounded-full mb-2">Register Now</Button>
                        </Link>
                      </SheetClose>
                      <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Portals</p>
                      {portalLinks.map((p) => (
                        <SheetClose key={p.href} asChild>
                          <Link
                            to={p.href}
                            className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted hover:text-primary"
                          >
                            {p.label}
                          </Link>
                        </SheetClose>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>
    </>
  );
}
