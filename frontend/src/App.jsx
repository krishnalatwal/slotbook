import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "./lib/auth";

function Header() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-bold text-teal-700">
          SlotBook
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <NavLink
            to="/manage"
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 ${isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"}`
            }
          >
            Manage a booking
          </NavLink>
          {user ? (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 ${isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"}`
                }
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/setup"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 ${isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"}`
                }
              >
                Setup
              </NavLink>
              <button
                onClick={handleSignOut}
                className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-50"
              >
                Sign out
              </button>
            </>
          ) : (
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 ${isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"}`
              }
            >
              For businesses
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6">
        <p className="text-center text-xs text-slate-400">
          SlotBook — free appointment booking for clinics and salons. All times
          are shown in Indian Standard Time (IST).
        </p>
      </footer>
    </div>
  );
}
