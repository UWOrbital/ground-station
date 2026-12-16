import { Link } from "react-router-dom";
import orbital_logo from "../assets/orbital_logo.png";
// import { CSS_VARIABLES } from "../utils/themes";
import { NAVIGATION_LINKS } from "../utils/routes";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/button";

/**
 * @brief Nav component displaying the navigation bar
 * @return tsx element of Nav component
 */
function Nav() {
  const { status, logout } = useAuth();
  const signedIn = status === "signedIn";

  return (
    <nav className="px-7 h-12 pb-3 flex items-center justify-between m-4 text-white border-b border-border/40 z-50">
      {/* Logo */}
      <div>
        <Link to="/" className="inline-block hover:opacity-80 transition-opacity">
          <img src={orbital_logo} alt="orbital-logo" className="mt-1 h-11 w-auto" />
        </Link>
      </div>

      {/* Navigation Links */}
      <div className="flex items-center space-x-7">
        {NAVIGATION_LINKS.filter((link) => signedIn || !link.requiresAuth).map((link) => (
          <Link key={link.url} to={link.url} className="hover:underline">
            {link.text}
          </Link>
        ))}
        {/* Hidden until the auth status is known so a signed-in user never sees Login flash */}
        {signedIn ? (
          <div className="flex items-center gap-3">
            {/* TODO(#8): point Profile at /profile once that page exists */}
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent font-[Jaldi] font-bold"
              asChild
            >
              <Link to="/profile/settings">Profile</Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent font-[Jaldi] font-bold"
              onClick={() => void logout()}
            >
              Logout
            </Button>
          </div>
        ) : (
          status === "signedOut" && (
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent font-[Jaldi] font-bold"
                asChild
              >
                <Link to="/login">Login</Link>
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="bg-white text-black hover:bg-white/90 font-[Jaldi] font-bold"
                asChild
              >
                <Link to="/sign-up">Sign Up</Link>
              </Button>
            </div>
          )
        )}
      </div>
    </nav>
  );
}

export default Nav;
