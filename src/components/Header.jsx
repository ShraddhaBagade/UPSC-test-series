import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
import ExamByteLogo from "./ExamByteLogo";

const navigation = [
  { label: "Test Series", href: "/tests" },
  { label: "Study Material", href: "/#study-material" },
  { label: "Bundles", href: "/#bundles" },
  { label: "Contact", href: "/#contact" },
  { label: "About", href: "/about" },
];

const allowedDestinations = ["/checkout", "/my-purchases", "/account"];

function clearTestSelection() {
  try {
    sessionStorage.removeItem("exambyte-test-catalog-selection");
  } catch {
    // Navigation still works if session storage is unavailable.
  }
}

export default function Header({ forceLight = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("theme") || "light",
  );
  const profileRef = useRef(null);

  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const requestedReturnTo = allowedDestinations.includes(location.pathname)
    ? location.pathname
    : searchParams.get("returnTo") || searchParams.get("redirect");

  const returnTo = allowedDestinations.includes(requestedReturnTo)
    ? requestedReturnTo
    : "/my-purchases";

  const loginHref = `/login?returnTo=${encodeURIComponent(returnTo)}`;
  const registerHref = `/register?returnTo=${encodeURIComponent(returnTo)}`;

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Account";

  const initial = String(displayName).trim().charAt(0).toUpperCase() || "U";

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", !forceLight && theme === "dark");
    if (!forceLight) localStorage.setItem("theme", theme);
  }, [theme, forceLight]);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function toggleTheme() {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Could not log out:", error.message);
      return;
    }

    setProfileOpen(false);
    setMenuOpen(false);
    navigate("/", { replace: true });
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 text-slate-900 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 dark:text-white">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-5 px-5 sm:px-6">
        <Link to="/" className="shrink-0" aria-label="ExamByte home">
          <ExamByteLogo />
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-5 lg:flex xl:gap-8">
          {navigation.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={item.href === "/tests" ? clearTestSelection : undefined}
              className="whitespace-nowrap text-sm font-semibold text-slate-600 transition hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {!authLoading && user && (
            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-label={`Open profile menu for ${displayName}`}
                aria-expanded={profileOpen}
                aria-controls="header-profile-menu"
                onClick={() => {
                  setMenuOpen(false);
                  setProfileOpen((open) => !open);
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400 bg-slate-950 text-base font-extrabold text-amber-300 shadow-sm transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
                {initial}
              </button>

              {profileOpen && (
                <div
                  id="header-profile-menu"
                  className="absolute right-0 top-full z-50 mt-3 w-72 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-3 py-3 dark:border-slate-700">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Signed in as
                    </p>
                    <p
                      className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white"
                      title={user.email || ""}>
                      {user.email}
                    </p>
                  </div>

                  <Link
                    to="/my-purchases"
                    onClick={() => setProfileOpen(false)}
                    className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-amber-50 dark:text-slate-200 dark:hover:bg-slate-800">
                    <BookOpen size={18} />
                    My Study Notes
                  </Link>

                  <Link
                    to="/account"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-amber-50 dark:text-slate-200 dark:hover:bg-slate-800">
                    <UserRound size={18} />
                    Account
                  </Link>

                  {!forceLight && (
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-amber-50 dark:text-slate-200 dark:hover:bg-slate-800">
                      {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
                      Switch to {theme === "light" ? "dark" : "light"} mode
                    </button>
                  )}

                  <div className="mt-2 border-t border-slate-100 pt-2 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-slate-800">
                      <LogOut size={18} />
                      Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {!authLoading && !user && (
            <div className="hidden items-center gap-2 lg:flex">
              {!forceLight && (
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                  className="rounded-xl p-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                  {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
                </button>
              )}

              <Link
                to={loginHref}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                Login
              </Link>

              <Link
                to={registerHref}
                className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300">
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              setMenuOpen((open) => !open);
            }}
            className="rounded-xl p-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            aria-controls="header-mobile-menu">
            {menuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="header-mobile-menu"
          className="border-t border-slate-100 bg-white px-5 py-5 dark:border-slate-800 dark:bg-slate-950 lg:hidden">
          <nav
            aria-label="Mobile navigation"
            className="mx-auto flex max-w-7xl flex-col gap-1">
            {navigation.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => {
                  if (item.href === "/tests") clearTestSelection();
                  setMenuOpen(false);
                }}
                className="rounded-xl px-3 py-2.5 font-semibold text-slate-700 hover:bg-amber-50 dark:text-slate-200 dark:hover:bg-slate-800">
                {item.label}
              </a>
            ))}

            {!authLoading && !user && (
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {!forceLight && (
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left font-semibold text-slate-700 dark:text-slate-200">
                    {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
                    Switch to {theme === "light" ? "dark" : "light"} mode
                  </button>
                )}

                <div className="flex gap-2">
                  <Link
                    to={loginHref}
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-semibold text-slate-800 dark:bg-slate-800 dark:text-white">
                    <LogIn size={16} className="mr-2 inline" />
                    Login
                  </Link>
                  <Link
                    to={registerHref}
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-semibold text-white dark:bg-amber-400 dark:text-slate-950">
                    <UserPlus size={16} className="mr-2 inline" />
                    Register
                  </Link>
                </div>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
