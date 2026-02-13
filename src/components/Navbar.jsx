import { NavLink, useLocation } from 'react-router-dom';

export default function Navbar() {
    const location = useLocation();

    return (
        <nav className="navbar" id="main-nav">
            <div className="navbar-inner">
                <NavLink to="/" className="navbar-logo">
                    <div className="logo-icon">🌿</div>
                    <span>GreenChain</span>
                </NavLink>

                <ul className="navbar-links">
                    <li>
                        <NavLink
                            to="/"
                            className={location.pathname === '/' ? 'active' : ''}
                            id="nav-home"
                        >
                            Home
                        </NavLink>
                    </li>
                    <li>
                        <NavLink
                            to="/input"
                            className={location.pathname === '/input' ? 'active' : ''}
                            id="nav-input"
                        >
                            Upload Data
                        </NavLink>
                    </li>
                    <li>
                        <NavLink
                            to="/dashboard"
                            className={location.pathname === '/dashboard' ? 'active' : ''}
                            id="nav-dashboard"
                        >
                            Dashboard
                        </NavLink>
                    </li>
                </ul>
            </div>
        </nav>
    );
}
