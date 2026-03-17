import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

function Navbar({ isAuthenticated, setIsAuthenticated, user }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setIsAuthenticated(false);
    // Явно перенаправляем на страницу входа
    navigate('/login');
  };

  return (
    <nav>
      <div className="nav-container">
        <Link to="/" className="nav-logo">Мой магазин</Link>
        <div className="nav-links">
          <Link to="/">Главная</Link>
          {!isAuthenticated ? (
            <>
              <Link to="/login">Вход</Link>
              <Link to="/register">Регистрация</Link>
            </>
          ) : (
            <>
              <Link to="/products">Товары</Link>
              {user?.role === 'admin' && <Link to="/users">Пользователи</Link>}
            </>
          )}
        </div>
        {isAuthenticated && user && (
          <div className="user-info">
            <span className="user-email">{user.email}</span>
            <span className="user-role">
              {user.role === 'admin' && '👑'}
              {user.role === 'seller' && '🛒'}
              {user.role === 'user' && '👤'}
              {user.role}
            </span>
            <button onClick={handleLogout} className="logout-btn">Выйти</button>
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;